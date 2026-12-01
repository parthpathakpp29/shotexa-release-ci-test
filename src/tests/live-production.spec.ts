import { expect, test } from "@playwright/test";
import { sitemapPaths } from "@/config/routes";

test("public production has complete SEO, indexability and excluded unfinished routes", async ({ page, request }) => {
  test.setTimeout(180_000);
  const google: string[] = [];
  page.on("request", (r) => { if (/googletagmanager\.com|google-analytics\.com/.test(r.url())) google.push(r.url()); });
  for (const route of ["/", "/tools", "/stitch-screenshots", "/compare-screenshots", "/redact-screenshot", "/pdf-to-png", "/webp-to-jpg", "/privacy"]) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(canonical).not.toBeNull();
    expect(new URL(canonical!).href).toBe(new URL(route, "https://shotexa.com").href);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /index, follow/);
    await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute("content", /noindex/);
  }
  expect(google).toEqual([]);
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  const text = await robots.text();
  expect(text).toContain("Allow: /");
  expect(text).toContain("Disallow: /spikes/");
  expect(text).toContain("Sitemap: https://shotexa.com/sitemap.xml");
  expect(text).not.toMatch(/Disallow: \/\s/);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]).sort()).toEqual(sitemapPaths().map((p) => `https://shotexa.com${p === "/" ? "" : p}`).sort());
  expect(xml).not.toMatch(/heic|\/share|\/spikes/);
  for (const route of ["/heic-to-jpg", "/heic-to-png", "/share", "/share/manage", "/spikes/stitch", "/spikes/ocr", "/spikes/pdf", "/spikes/metadata", "/spikes/memory"]) {
    const r = await request.get(route); expect(r.status(), route).toBe(404); expect(await r.text(), route).toContain("noindex");
  }
});
