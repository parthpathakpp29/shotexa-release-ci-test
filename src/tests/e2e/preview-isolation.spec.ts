import { expect, test } from "@playwright/test";
import { PNG } from "pngjs";

test("successive worker previews retain distinct original pixels", async ({ page }, info) => {
  await page.addInitScript(() => {
    type Entry = { bitmap: ImageBitmap };
    const entries: Entry[] = [];
    const sample = (bitmap: ImageBitmap) => {
      const c = document.createElement("canvas"); c.width = bitmap.width; c.height = bitmap.height;
      const ctx = c.getContext("2d")!; ctx.drawImage(bitmap, 0, 0);
      const pixel = Array.from(ctx.getImageData(120, 80, 1, 1).data);
      c.width = c.height = 0; return pixel;
    };
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener("message", (event) => {
          if (event.data.type === "SUCCESS" && event.data.jobId.startsWith("image.preview:")) {
            const bitmap = event.data.output.bitmap as ImageBitmap;
            // Do not draw on arrival: that can force a lazy native surface to
            // materialize and conceal mutation by a later worker decode.
            entries.push({ bitmap });
          }
        });
      }
    };
    (window as Window & { previewCount?: () => number }).previewCount = () => entries.length;
    (window as Window & { previewEvidence?: () => unknown }).previewEvidence = () => entries.map(({ bitmap }) => ({ retained: sample(bitmap) }));
  });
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
  const evidence = () => page.evaluate(() => (window as Window & { previewEvidence?: () => Array<{ retained: number[] }> }).previewEvidence?.() ?? []);
  await expect.poll(() => page.evaluate(() => (window as Window & { previewCount?: () => number }).previewCount?.() ?? 0)).toBe(2);
  const actual = await evidence();
  await info.attach("worker-preview-pixels", { body: JSON.stringify(actual), contentType: "application/json" });
  expect(actual).toEqual([
    { retained: [40, 80, 200, 255] },
    { retained: [220, 40, 40, 255] },
  ]);
});
