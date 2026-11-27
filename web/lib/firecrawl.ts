/** Rung 1: read the listing into structured data with Firecrawl (POST /v2/scrape, JSON format). */
import { env } from "./env";

export interface ListingFields {
  title?: string;
  building_name?: string;
  locality?: string;
  city?: string;
  address?: string;
  rent?: string;
  deposit?: string;
  bhk?: string;
  availability_status?: "available" | "rented" | "unknown";
  availability_text?: string;
  posted_date?: string;
  contact_phone?: string;
  latitude?: number;
  longitude?: number;
}

const SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    building_name: { type: "string", description: "Name of the building / housing society (e.g. 'Shanti Niwas CHS')" },
    locality: { type: "string" },
    city: { type: "string" },
    address: { type: "string" },
    rent: { type: "string" },
    deposit: { type: "string" },
    bhk: { type: "string" },
    availability_status: {
      type: "string",
      enum: ["available", "rented", "unknown"],
      description: "'rented' only if the page explicitly says the flat is rented out / no longer available",
    },
    availability_text: { type: "string", description: "The exact availability wording on the page, if any" },
    posted_date: { type: "string" },
    contact_phone: { type: "string", description: "Owner or broker phone number shown on the page, digits only with country code if shown" },
    latitude: { type: "number" },
    longitude: { type: "number" },
  },
  required: ["building_name"],
};

const PROMPT =
  "This is a rental flat listing. Extract the building or society name, locality, rent, deposit, availability status, " +
  "posted date, the contact phone number if shown, and map coordinates if present. Do not guess values that are not on the page.";

export async function scrapeListing(url: string): Promise<{ fields: ListingFields; source: "firecrawl" | "json-ld"; raw?: unknown }> {
  const key = env.firecrawlKey();
  if (key) {
    const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        onlyMainContent: true,
        formats: [{ type: "json", schema: SCHEMA, prompt: PROMPT }],
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { success?: boolean; data?: Record<string, unknown>; error?: string };
    if (!res.ok || body.success === false) {
      throw new Error(`Firecrawl ${res.status}: ${body.error ?? "scrape failed"}`);
    }
    const data = body.data ?? {};
    const fields = (data.json ?? data.extract ?? {}) as ListingFields;
    return { fields, source: "firecrawl", raw: { metadata: data.metadata, warning: data.warning } };
  }
  // No key configured: read the page's JSON-LD (our labeled demo listing exposes it). The timeline says so.
  const html = await (await fetch(url)).text();
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!m) throw new Error("FIRECRAWL_API_KEY not set and the page has no JSON-LD to fall back on");
  return { fields: JSON.parse(m[1]).nazar as ListingFields, source: "json-ld" };
}
