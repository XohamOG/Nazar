# ElevenLabs agent setup (P3, ~20 min)

Rung 2 of the ladder: an ElevenLabs Agent phones the owner in Hindi, asks whether the flat is still available, and returns structured answers. The server starts the call with `POST /v1/convai/twilio/outbound-call` (`web/lib/elevenlabs.ts`) and reads the result from the post-call webhook (`web/app/api/elevenlabs/webhook/route.ts`). If the webhook isn't reachable (local dev), it polls `GET /v1/convai/conversations/{id}` instead.

## 1. Accounts
- ElevenLabs account: claim the hackathon credits via the ElevenLabs Discord (link on the Dev3pack prize page).
- Twilio trial: buy/claim a number. On a trial you can only call **verified** numbers, so verify the phone of the teammate playing the owner.

## 2. Create the agent (ElevenLabs dashboard → Agents → New agent → Blank)
**Name:** Nazar Caller
**Language:** Hindi (add English and Marathi as additional languages if offered)
**Voice:** any natural Hindi female/male voice
**Max call duration:** 120 s

**First message:**
```
Namaste! Main Nazar ki AI assistant bol rahi hoon. {{building_name}}, {{locality}} wale flat ki listing ke baare mein ek chhota sa sawaal tha. Kya yeh flat abhi bhi rent ke liye available hai?
```

**System prompt:**
```
You are Nazar's AI phone assistant calling a flat owner or broker in Mumbai about their rental listing
"{{listing_title}}" in {{building_name}}, {{locality}} (rent {{rent}}).

Rules:
- Speak natural, polite Hindi. If the person answers in Marathi or English, switch to their language.
- You already said you are an AI assistant. If asked, say you are verifying listings for a renter and the call takes one minute.
- Ask only: (1) is the flat still available for rent, (2) the exact building / society name.
- Do not negotiate, do not ask for personal details, do not promise anything.
- As soon as you have both answers, thank them and end the call.
- If they are busy or refuse, thank them and end the call.
```

**Dynamic variables** (the server sends these): `building_name`, `locality`, `listing_title`, `rent`.

## 3. Data collection (Agent → Analysis → Data collection)
| Identifier | Type | Description |
|---|---|---|
| `available` | boolean | true if the person said the flat is still available for rent; false if they said it is rented / not available. Leave empty if unclear. |
| `building_name` | string | The building or society name the person confirmed, exactly as they said it. |
| `notes` | string | Anything useful in one short sentence (e.g. "available from 1 Dec", "broker, not owner"). |

## 4. Phone number
Agents → Phone numbers → Import → Twilio. Paste the Twilio SID, auth token and number. Copy the **phone number ID** it shows.

## 5. Post-call webhook
Settings (workspace) → Webhooks → add `https://<your-vercel-app>/api/elevenlabs/webhook`, event **post-call transcription**. Copy the **HMAC secret**. Then enable that webhook for the Nazar Caller agent (Agent → Advanced/Post-call webhook).

## 6. Env vars (web/.env.local and Vercel)
```
ELEVENLABS_API_KEY=...
ELEVENLABS_AGENT_ID=...               # agent page URL / settings
ELEVENLABS_AGENT_PHONE_NUMBER_ID=...  # step 4
ELEVENLABS_WEBHOOK_SECRET=...         # step 5
DEMO_OWNER_PHONE=+91XXXXXXXXXX        # the teammate playing the owner (Twilio-verified)
```
The server only dials the number typed into the console or `DEMO_OWNER_PHONE`. It never auto-dials numbers scraped from listings unless you set `ALLOW_LISTING_CALLS=true`.

## 7. Test
Run the console locally, click **Use the demo listing**, then **Ask Nazar**. The teammate's phone rings. Answer "haan, available hai, Shanti Niwas". Within ~10 s of hanging up, the timeline shows "Owner says: still available" with the transcript, then posts the question on Solana.
