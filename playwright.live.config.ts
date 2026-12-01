import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
const origin = "https://shotexa.com";
if (process.env.E2E_BASE_URL !== origin) throw new Error("Only the approved public production domain is allowed");
export default defineConfig({
  ...base,
  testDir: "src/tests",
  expect: { timeout: 30_000 },
  webServer: undefined,
  outputDir: "test-results/live-production",
  projects: base.projects?.filter((p) => p.name !== "firefox").map((p) => ({ ...p, testMatch: /\.spec\.ts$/ })),
  use: { ...base.use, baseURL: origin, extraHTTPHeaders: { "x-vercel-skip-toolbar": "1" }, storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: "shotexa.analytics-consent.v1", value: "rejected" }, { name: "shotexa.vercel-analytics-opt-out.v1", value: "true" }] }] } },
});
