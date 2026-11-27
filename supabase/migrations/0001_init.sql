-- Nazar schema: questions climb a ladder (web → call → humans), every step is a
-- ladder_event (Realtime drives the agent console), evidence stays private until
-- resolution, and facts mirror the on-chain Fact accounts.

create extension if not exists postgis;
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- questions
create table if not exists public.questions (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- ladder state: web | calling | human | answered | resolved | unresolved | failed
  stage            text not null default 'web',
  template         int  not null default 1,
  subject_url      text not null,
  fact_key         text not null,                 -- hex sha256(template ‖ subject)
  question_text    text not null,
  building_name    text,
  extracted        jsonb,                          -- Firecrawl JSON
  call_result      jsonb,                          -- ElevenLabs data-collection fields + summary
  answer           int,                            -- 0 NO, 1 YES, 2 CAN'T TELL
  answered_by      text,                           -- web | call | humans | fact
  lat              double precision,
  lon              double precision,
  location         geography(Point, 4326),
  radius_m         int not null default 150,
  bounty           numeric,                        -- tUSDC per verifier
  onchain_id       text,                           -- u64 as string
  onchain_pubkey   text unique,
  onchain_status   text,                           -- mirrors QuestionStatus
  commit_deadline  timestamptz,
  reveal_deadline  timestamptz,
  commits          int not null default 0,
  reveals          int not null default 0,
  attested         int not null default 0,
  fact_pubkey      text,
  locked_until     timestamptz                     -- tick lock so two consoles don't double-send txs
);
create index if not exists questions_stage_idx on public.questions (stage);
create index if not exists questions_location_idx on public.questions using gist (location);
create index if not exists questions_fact_key_idx on public.questions (fact_key);

-- Phone numbers never leave the server: separate table, no anon access.
create table if not exists public.question_private (
  question_id    uuid primary key references public.questions(id) on delete cascade,
  contact_phone  text,
  call_id        text                              -- ElevenLabs conversation_id
);

-- ---------------------------------------------------------------- ladder events
create table if not exists public.ladder_events (
  id           bigserial primary key,
  question_id  uuid not null references public.questions(id) on delete cascade,
  created_at   timestamptz not null default now(),
  step         text not null,                      -- web | call | human | commit | reveal | attest | resolve | fact | fact_read
  status       text not null,                      -- started | done | skipped | failed | info
  title        text not null,
  detail       jsonb,
  tx_sig       text
);
create index if not exists ladder_events_q_idx on public.ladder_events (question_id, id);

-- ---------------------------------------------------------------- verifiers
create table if not exists public.verifiers (
  wallet         text primary key,
  device_mint    text unique,
  registered_tx  text,
  last_lat       double precision,
  last_lon       double precision,
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------- commitments (private)
create table if not exists public.commitments (
  id             bigserial primary key,
  question_id    uuid not null references public.questions(id) on delete cascade,
  verifier       text not null,
  created_at     timestamptz not null default now(),
  evidence       jsonb not null,                   -- canonical evidence JSON (photo hash, GPS, time)
  evidence_hash  text not null,                    -- hex sha256(canonical evidence)
  photo_sha256   text not null,
  photo_path     text not null,                    -- storage path in bucket "evidence"
  commit_tx      text,
  revealed       boolean not null default false,
  answer         int,
  reveal_tx      text,
  attestation    text not null default 'pending',  -- pending | passed | failed
  attest_reason  text,
  attest_detail  jsonb,
  attest_tx      text,
  unique (question_id, verifier)
);
-- the same photo can't be reused for two answers
create unique index if not exists commitments_photo_unique on public.commitments (photo_sha256);

-- ---------------------------------------------------------------- facts
create table if not exists public.facts (
  fact_key      text primary key,
  fact_pubkey   text not null,
  question_id   uuid references public.questions(id),
  subject_url   text not null,
  question_text text not null,
  answer        int not null,
  verified_at   timestamptz not null,
  expires_at    timestamptz not null,
  read_price    numeric not null,
  reads         int not null default 0
);

-- What a reader pays for: photos, GPS, call summary. Server-only.
create table if not exists public.fact_bundles (
  fact_key  text primary key references public.facts(fact_key) on delete cascade,
  bundle    jsonb not null
);

create table if not exists public.fact_reads (
  id          bigserial primary key,
  fact_key    text not null references public.facts(fact_key) on delete cascade,
  reader      text not null,
  tx_sig      text not null unique,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------- functions
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  if new.lat is not null and new.lon is not null then
    new.location = st_setsrid(st_makepoint(new.lon, new.lat), 4326)::geography;
  end if;
  return new;
end $$;

drop trigger if exists questions_touch on public.questions;
create trigger questions_touch before insert or update on public.questions
  for each row execute function public.touch_updated_at();

-- Take the per-question tick lock for p_secs seconds; returns true if acquired.
create or replace function public.try_lock_question(p_id uuid, p_secs int default 25)
returns boolean language plpgsql as $$
declare got int;
begin
  update public.questions set locked_until = now() + make_interval(secs => p_secs)
   where id = p_id and (locked_until is null or locked_until < now());
  get diagnostics got = row_count;
  return got = 1;
end $$;

create or replace function public.unlock_question(p_id uuid) returns void language sql as $$
  update public.questions set locked_until = null where id = p_id
$$;

create or replace function public.increment_fact_reads(p_key text) returns void language sql as $$
  update public.facts set reads = reads + 1 where fact_key = p_key
$$;

-- Open human-verification jobs near a point, nearest first.
create or replace function public.nearby_questions(p_lat double precision, p_lon double precision, p_km double precision default 10)
returns table (
  id uuid, question_text text, building_name text, subject_url text, lat double precision, lon double precision,
  radius_m int, bounty numeric, onchain_pubkey text, onchain_status text, commit_deadline timestamptz,
  reveal_deadline timestamptz, commits int, distance_m double precision
)
language sql stable as $$
  select q.id, q.question_text, q.building_name, q.subject_url, q.lat, q.lon, q.radius_m, q.bounty,
         q.onchain_pubkey, q.onchain_status, q.commit_deadline, q.reveal_deadline, q.commits,
         st_distance(q.location, st_setsrid(st_makepoint(p_lon, p_lat), 4326)::geography) as distance_m
  from public.questions q
  where q.stage = 'human'
    and q.onchain_pubkey is not null
    and st_dwithin(q.location, st_setsrid(st_makepoint(p_lon, p_lat), 4326)::geography, p_km * 1000)
  order by distance_m asc
  limit 50
$$;

-- ---------------------------------------------------------------- row level security
alter table public.questions        enable row level security;
alter table public.question_private enable row level security;
alter table public.ladder_events    enable row level security;
alter table public.verifiers        enable row level security;
alter table public.commitments      enable row level security;
alter table public.facts            enable row level security;
alter table public.fact_bundles     enable row level security;
alter table public.fact_reads       enable row level security;

-- Public (anon) can read what the console shows. All writes go through the server (service role).
drop policy if exists "public read questions" on public.questions;
create policy "public read questions" on public.questions for select using (true);
drop policy if exists "public read ladder" on public.ladder_events;
create policy "public read ladder" on public.ladder_events for select using (true);
drop policy if exists "public read facts" on public.facts;
create policy "public read facts" on public.facts for select using (true);
drop policy if exists "public read fact reads" on public.fact_reads;
create policy "public read fact reads" on public.fact_reads for select using (true);
drop policy if exists "public read verifiers" on public.verifiers;
create policy "public read verifiers" on public.verifiers for select using (true);
-- question_private, commitments, fact_bundles: no policies → service role only.

-- ---------------------------------------------------------------- Supabase-only setup
do $$
begin
  -- Realtime: the console subscribes to these.
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.ladder_events;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.questions;
    exception when duplicate_object then null;
    end;
  end if;
  -- Private storage bucket for verifier photos.
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public) values ('evidence', 'evidence', false)
    on conflict (id) do nothing;
  end if;
end $$;
