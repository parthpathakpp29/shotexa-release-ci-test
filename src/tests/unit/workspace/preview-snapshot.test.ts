import { afterEach, expect, it, vi } from "vitest";
import { snapshotPreview } from "@/core/image/preview";
afterEach(() => vi.unstubAllGlobals());
const bitmap = () => ({ width: 2, height: 1, close: vi.fn() }) as unknown as ImageBitmap;
function setup(read = () => ({ width: 2, height: 1, data: new Uint8ClampedArray([10, 20, 30, 255, 90, 80, 70, 255]) })) {
  const canvas = { width: 2, height: 1, getContext: () => ({ drawImage: vi.fn(), getImageData: read }) };
  vi.stubGlobal("OffscreenCanvas", class { constructor() { return canvas; } });
  return canvas;
}
it("retains an owned pixel source and releases native surfaces before the new bitmap", async () => {
  const canvas = setup(), original = bitmap(), stable = bitmap();
  const decode = vi.fn(async (pixels: ImageData) => {
    expect(original.close).toHaveBeenCalledOnce();
    expect([canvas.width, canvas.height]).toEqual([0, 0]);
    expect(Array.from(pixels.data)).toEqual([10, 20, 30, 255, 90, 80, 70, 255]);
    return stable;
  });
  vi.stubGlobal("createImageBitmap", decode);
  expect(await snapshotPreview(original)).toBe(stable);
  expect(original.close).toHaveBeenCalledOnce(); expect(stable.close).not.toHaveBeenCalled();
});
it("closes both original and late snapshot when cancelled", async () => {
  setup(); const original = bitmap(), stable = bitmap(), abort = new AbortController();
  vi.stubGlobal("createImageBitmap", vi.fn(async () => { abort.abort(); return stable; }));
  await expect(snapshotPreview(original, abort.signal)).rejects.toMatchObject({ code: "CANCELLED" });
  expect(original.close).toHaveBeenCalledOnce(); expect(stable.close).toHaveBeenCalledOnce();
});
it("releases the native source and canvas if pixel readback fails", async () => {
  const canvas = setup(() => { throw new Error("readback failed"); }), original = bitmap();
  await expect(snapshotPreview(original)).rejects.toThrow("readback failed");
  expect(original.close).toHaveBeenCalledOnce(); expect([canvas.width, canvas.height]).toEqual([0, 0]);
});
