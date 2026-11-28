#!/usr/bin/env node
// Push the devnet values the web server needs into the Vercel project, without printing any secret.
// Reads .keys/devnet-state.json and .keys/{agent,attestor,agent-b}.json written by setup-devnet.ts.
//   VERCEL_TOKEN=... node scripts/vercel-env.mjs [--project nazar] [--team xohamogs-projects]
import fs from "node:fs";
import path from "node:path";

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : dflt;
};
const token = process.env.VERCEL_TOKEN;
const project = arg("project", process.env.VERCEL_PROJECT ?? "nazar");
const team = arg("team", process.env.VERCEL_TEAM ?? "xohamogs-projects");
if (!token) {
  console.log("VERCEL_TOKEN not set: skipping Vercel env sync");
  process.exit(0);
}

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const keys = path.join(root, ".keys");
const state = JSON.parse(fs.readFileSync(path.join(keys, "devnet-state.json"), "utf8"));
const secretKey = (name) => JSON.stringify(JSON.parse(fs.readFileSync(path.join(keys, `${name}.json`), "utf8")));

const vars = [
  ["NAZAR_PROGRAM_ID", state.programId, "encrypted"],
  ["USDC_MINT", state.usdcMint, "encrypted"],
  ["DEVICE_TOKEN_GROUP", state.deviceGroup, "encrypted"],
  ["TREASURY_TOKEN_ACCOUNT", state.treasury, "encrypted"],
  ["AGENT_SECRET_KEY", secretKey("agent"), "sensitive"],
  ["ATTESTOR_SECRET_KEY", secretKey("attestor"), "sensitive"],
  ["READER_SECRET_KEY", secretKey("agent-b"), "sensitive"],
];

let failed = 0;
for (const [key, value, type] of vars) {
  if (!value) {
    console.log(`missing value for ${key}`);
    failed++;
    continue;
  }
  const url = `https://api.vercel.com/v10/projects/${encodeURIComponent(project)}/env?upsert=true&slug=${encodeURIComponent(team)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ key, value, type, target: ["production", "preview"] }),
  });
  if (res.ok) {
    console.log(`set ${key} (${type})`);
  } else {
    // The error body never contains the value we sent; print it for diagnosis.
    const body = (await res.text()).slice(0, 300);
    console.log(`failed ${key}: HTTP ${res.status} ${body}`);
    failed++;
  }
}
if (failed) process.exit(1);
