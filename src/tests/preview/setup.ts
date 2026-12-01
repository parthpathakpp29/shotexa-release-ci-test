import { request } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
export default async function setup() {
  const origin = new URL(process.env.E2E_BASE_URL!).origin;
  const client = await request.newContext();
  try {
    const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
    const response = await client.get(origin, { headers: secret ? { "x-vercel-protection-bypass": secret, "x-vercel-set-bypass-cookie": "true" } : {} });
    if (!response.ok()) throw new Error(`Preview entry returned HTTP ${response.status()}; authenticated Preview access is required`);
    const state = await client.storageState();
    // A domain-scoped cookie avoids sending a bypass credential to vendor/analytics hosts.
    state.origins = [{ origin, localStorage: [{ name: "shotexa.analytics-consent.v1", value: "rejected" }, { name: "shotexa.vercel-analytics-opt-out.v1", value: "true" }] }];
    await mkdir(".cache", { recursive: true });
    await writeFile(".cache/preview-auth-state.json", JSON.stringify(state));
  } finally { await client.dispose(); }
}
