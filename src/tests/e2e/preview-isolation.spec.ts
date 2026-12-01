import { expect, test } from "@playwright/test";
import { PNG } from "pngjs";
import { readFileSync } from "node:fs";

for (const width of [390, 1440]) test(`distinct previews produce measured changes and a real PNG at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 960 });
  const panel = (changed: boolean) => {
    const p = new PNG({ width: 400, height: 300 });
    for (let y = 0; y < 300; y++) for (let x = 0; x < 400; x++) {
      const red = changed && x >= 100 && x < 180 && y >= 60 && y < 110;
      p.data.set(red ? [220, 40, 40, 255] : [40, 80, 200, 255], (y * 400 + x) * 4);
    }
    return { name: changed ? "after.png" : "before.png", mimeType: "image/png", buffer: PNG.sync.write(p) };
  };
  await page.goto("/compare-screenshots");
  await page.getByTestId("file-input").setInputFiles([panel(false), panel(true)]);
  await page.getByRole("radiogroup", { name: "Comparison view" }).getByRole("radio", { name: "Difference", exact: true }).click();
  await expect(page.getByTestId("compare-difference-stats")).toContainText("1 changed region");
  const [summaryDownload] = await Promise.all([page.waitForEvent("download"), page.getByTestId("compare-report-json").click()]);
  const summary = JSON.parse(readFileSync((await summaryDownload.path())!, "utf8"));
  expect(summary.totals.changedPixels).toBe(4000);
  expect(summary.totals.changedRegions).toBe(1);
  const [download] = await Promise.all([page.waitForEvent("download"), width < 768 ? page.getByRole("button", { name: "Export", exact: true }).click() : page.getByTestId("export").click()]);
  const image = PNG.sync.read(readFileSync((await download.path())!));
  expect([image.width, image.height]).toEqual([400, 300]);
  const changed = (80 * image.width + 120) * 4;
  const unchanged = (200 * image.width + 300) * 4;
  expect(Array.from(image.data.subarray(changed, changed + 3))).not.toEqual(Array.from(image.data.subarray(unchanged, unchanged + 3)));
});
