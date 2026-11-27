# Runbook: Supabase + web console + Vercel (P3)

Needs: P1 has deployed the program and run `scripts/setup-devnet.ts` (it prints the Solana env values and writes `.keys/`).

## 1. Supabase (~10 min)
1. Create a project at supabase.com (region: Mumbai `ap-south-1` if offered).
2. SQL editor → paste all of `supabase/migrations/0001_init.sql` → Run. It's idempotent; re-running is safe.
   (Or with the CLI: `supabase link --project-ref <ref> && supabase db push`.)
3. Check: Database → Replication shows `ladder_events` and `questions` in `supabase_realtime`. Storage shows a **private** bucket `evidence`.
4. Settings → API: copy the URL, the `anon` key and the `service_role` key.

## 2. Keys from the other sponsors
- Firecrawl: firecrawl.dev → API key.
- ElevenLabs + Twilio: `docs/ELEVENLABS_AGENT.md`.
- Vision (attestor nameplate check): a key for one of `gemini` | `anthropic` | `openai`; set `VISION_PROVIDER` and `VISION_API_KEY` (optionally `VISION_MODEL`).

## 3. Local run
```bash
cp .env.example web/.env.local     # fill every value (see comments in the file)
cd web && npm install && npm run dev
```
Open http://localhost:3000 → **Use the demo listing** → **Ask Nazar**.
- With no Firecrawl key, rung 1 reads the demo page's JSON-LD and the timeline says so.
- With no ElevenLabs keys, rung 2 is marked skipped and the question goes straight to humans.

## 4. Deploy to Vercel (= the live demo link)
1. vercel.com → New project → import `XohamOG/nazar` → **Root directory: `web`**.
2. Add every env var from `web/.env.local` (Project → Settings → Environment Variables). Secrets (`*_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) must **not** have the `NEXT_PUBLIC_` prefix.
3. Set `PUBLIC_BASE_URL=https://<project>.vercel.app` (used for the demo listing link).
4. Deploy. Then set the ElevenLabs webhook URL to `https://<project>.vercel.app/api/elevenlabs/webhook`.
5. Give P2 the URL: it goes into `app/.env` as `EXPO_PUBLIC_API_BASE_URL`.

## 5. Demo building
Set the `DEMO_*` env vars so `/demo/listing/shanti-niwas-302` describes a real building near you with a readable nameplate:
`DEMO_BUILDING_NAME`, `DEMO_LOCALITY`, `DEMO_ADDRESS`, `DEMO_LAT`, `DEMO_LON`, `DEMO_RENT`. The page is labeled as a demo listing.

## 6. Smoke test the whole ladder
1. Ask with the demo listing. The timeline should show web → call (phone rings) → "Posted on Solana" with an Explorer link.
2. Both phones open the job, capture the nameplate, answer YES, commit.
3. After the commit window (or the 3rd commit), both tap **Reveal**.
4. The console shows two attestations → resolve (payouts) → Fact recorded.
5. Facts page → **Buy evidence as Agent B** → photos + "hash matches the on-chain Fact" + royalty tx.

## Troubleshooting
| Symptom | Fix |
|---|---|
| `Missing env var X` in a timeline or API error | Add it in Vercel and redeploy. |
| Timeline doesn't update live | Realtime needs `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`; polling still works without them. |
| `insufficient funds` when posting | The agent wallet needs tUSDC + SOL: rerun `scripts/setup-devnet.ts`. |
| Call never finishes | Check the agent's data collection fields and the webhook; the server also polls the conversation every tick. |
| Firecrawl 4xx on a real listing site | Use the demo listing (some sites block scraping); the README says which one the demo used. |
