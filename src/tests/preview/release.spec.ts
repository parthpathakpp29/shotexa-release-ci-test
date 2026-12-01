import { expect, test } from "@playwright/test";
import { sitemapPaths } from "@/config/routes";

test("Preview keeps production canonicals, blocks indexing and excludes unfinished routes", async ({ page, request }) => {
  const google: string[] = [];
  page.on("request", (r) => { if (/googletagmanager\.com|google-analytics\.com/.test(r.url())) google.push(r.url()); });
  for (const route of ["/", "/tools", "/stitch-screenshots", "/compare-screenshots", "/redact-screenshot", "/pdf-to-png", "/webp-to-jpg", "/privacy"]) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(canonical).not.toBeNull();
    expect(new URL(canonical!).href).toBe(new URL(route, "https://shotexa.com").href);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("region", { name: "Analytics choices" })).toHaveCount(0);
  }
  expect(google).toEqual([]); // Analytics is intentionally disabled on non-indexable Previews.
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toMatch(/Disallow: \/\s/);
  const sitemap = await request.get("/sitemap.xml");
  const xml = await sitemap.text();
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  expect(urls.sort()).toEqual(sitemapPaths().map((p) => `https://shotexa.com${p === "/" ? "" : p}`).sort());
  expect(xml).not.toMatch(/heic|\/share|\/spikes/);
  for (const route of ["/heic-to-jpg", "/heic-to-png", "/share", "/share/manage", "/spikes/stitch", "/spikes/ocr", "/spikes/pdf", "/spikes/metadata", "/spikes/memory"]) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(404);
    expect(await response.text(), route).toContain("noindex");
  }
});
