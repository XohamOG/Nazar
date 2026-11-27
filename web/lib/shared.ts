/**
 * Hashing rules shared by the program, the Android app, the server and the scripts.
 * If you change anything here, change app/utils/nazar-crypto.ts and scripts/lib/nazar.ts too.
 */
import { createHash } from "crypto";

export const ANSWER = { NO: 0, YES: 1, CANT_TELL: 2 } as const;
export const ANSWER_LABEL: Record<number, string> = { 0: "NO", 1: "YES", 2: "CAN'T TELL" };
export const TEMPLATE = { LISTING_BUILDING_MATCHES: 1, SHOP_OPEN_NOW: 2, ITEM_IN_STOCK: 3 } as const;

export interface Evidence {
  photo_sha256: string;
  lat_e6: number;
  lon_e6: number;
  accuracy_m: number;
  captured_at: number;
  app_version: string;
}

export const sha256 = (...parts: (Buffer | Uint8Array | string)[]): Buffer => {
  const h = createHash("sha256");
  for (const p of parts) h.update(typeof p === "string" ? Buffer.from(p) : p);
  return h.digest();
};

/** JSON with sorted keys and no whitespace. */
export const canonicalJson = (obj: object): string =>
  JSON.stringify(
    Object.keys(obj)
      .sort()
      .reduce<Record<string, unknown>>((acc, k) => {
        acc[k] = (obj as Record<string, unknown>)[k];
        return acc;
      }, {}),
  );

export const evidenceHash = (e: Evidence): Buffer => sha256(canonicalJson(e));

/** fact_key = sha256(template ‖ lowercase trimmed subject) */
export const factKey = (template: number, subject: string): Buffer =>
  sha256(Buffer.from([template]), Buffer.from(subject.trim().toLowerCase()));

/** commitment = sha256(question ‖ verifier ‖ answer ‖ evidence_hash ‖ salt) */
export const computeCommitment = (
  question: Uint8Array,
  verifier: Uint8Array,
  answer: number,
  evidence: Uint8Array,
  salt: Uint8Array,
): Buffer => sha256(question, verifier, Buffer.from([answer]), evidence, salt);

/** Message a verifier signs to upload evidence for a question. */
export const evidenceUploadMessage = (questionPubkey: string, evidenceHashHex: string) =>
  `nazar-evidence:${questionPubkey}:${evidenceHashHex}`;

export function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Token-set similarity in [0,1] for nameplate vs expected building name. */
export function nameSimilarity(a: string, b: string): number {
  const norm = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9ऀ-ॿ ]+/g, " ")
        .split(/\s+/)
        .filter((t) => t.length > 1 && !["chs", "co", "op", "society", "ltd", "the", "bldg", "building"].includes(t)),
    );
  const A = norm(a);
  const B = norm(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  A.forEach((t) => B.has(t) && inter++);
  return inter / Math.min(A.size, B.size);
}
