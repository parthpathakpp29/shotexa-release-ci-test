import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
const target = new URL(process.env.E2E_BASE_URL ?? "https://invalid.example");
if (target.protocol !== "https:" || !/^shotexa-[a-z0-9-]+-parthpathakpp1s-projects\.vercel\.app$/.test(target.hostname)) throw new Error("An exact Shotexa Vercel Preview URL is required");
export default defineConfig({
  ...base,
  testDir: "src/tests",
  expect: { timeout: 30_000 },
  webServer: undefined,
  globalSetup: "./src/tests/preview/setup.ts",
  outputDir: "test-results/preview",
  projects: base.projects?.filter((project) => project.name !== "firefox").map((project) => ({ ...project, testMatch: /\.spec\.ts$/ })),
  // Vercel's review toolbar adds platform authentication POSTs. Use its documented
  // automation header, preserving the tool suites' strict no-upload assertions.
  use: { ...base.use, baseURL: target.origin, storageState: ".cache/preview-auth-state.json", extraHTTPHeaders: { "x-vercel-skip-toolbar": "1" } },
});
