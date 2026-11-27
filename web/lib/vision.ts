/**
 * Attestor vision check: read the nameplate/sign in a verifier's photo and flag
 * photos of screens or prints. Provider is chosen by VISION_PROVIDER (D10).
 */
import { env } from "./env";

export interface VisionVerdict {
  visible_text: string;
  building_name_seen: string | null;
  is_real_outdoor_photo: boolean;
  is_photo_of_screen_or_print: boolean;
  notes: string;
}

const prompt = (expected: string) =>
  `You are checking evidence for a verification job. The verifier was asked to photograph the nameplate, gate or ` +
  `sign of the building "${expected}". Look at the image and reply with ONLY a JSON object with keys: ` +
  `"visible_text" (all readable text on signs/nameplates, any language, transliterate Devanagari to Latin too), ` +
  `"building_name_seen" (the building/society name you can read, or null), ` +
  `"is_real_outdoor_photo" (true if this looks like a real photo taken at a building entrance or wall), ` +
  `"is_photo_of_screen_or_print" (true if it looks like a photo of a phone/computer screen or a printout), ` +
  `"notes" (one short sentence).`;

const parseJson = (text: string): VisionVerdict => {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error(`vision model returned no JSON: ${text.slice(0, 200)}`);
  return JSON.parse(m[0]) as VisionVerdict;
};

export const visionConfigured = () => Boolean(env.visionProvider() && env.visionKey());

export async function readNameplate(imageBase64: string, expectedName: string): Promise<VisionVerdict> {
  const provider = env.visionProvider();
  const key = env.visionKey()!;
  if (provider === "gemini") {
    const model = env.visionModel() ?? "gemini-2.5-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt(expectedName) }, { inline_data: { mime_type: "image/jpeg", data: imageBase64 } }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0 },
        }),
      },
    );
    const body = await res.json();
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
    return parseJson(body.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "");
  }
  if (provider === "anthropic") {
    const model = env.visionModel() ?? "claude-haiku-5-5";
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model,
        max_tokens: 500,
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: "image/jpeg", data: imageBase64 } },
              { type: "text", text: prompt(expectedName) },
            ],
          },
        ],
      }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
    return parseJson((body.content ?? []).map((c: { text?: string }) => c.text ?? "").join(""));
  }
  if (provider === "openai") {
    const model = env.visionModel() ?? "gpt-4o-mini";
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt(expectedName) },
              { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
            ],
          },
        ],
      }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(`OpenAI ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
    return parseJson(body.choices?.[0]?.message?.content ?? "");
  }
  throw new Error("VISION_PROVIDER must be gemini | anthropic | openai");
}
