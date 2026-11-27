import { NextResponse } from "next/server";

export const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" } });

export const fail = (e: unknown, status = 400) => {
  const message = e instanceof Error ? e.message : String(e);
  console.error(message);
  return json({ error: message }, status);
};
