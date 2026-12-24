import { afterEach, describe, expect, it, vi } from "vitest";
import { fitWithin, imageFileMessage, readImageFile } from "./image-file";

const image = (bytes: number, type = "image/jpeg") => new File([new Uint8Array(bytes)], "photo", { type });

function browser(width: number, height: number, blobSizes: number[]) {
  const close = vi.fn();
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width, height, close }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ fillRect: vi.fn(), drawImage: vi.fn() } as unknown as null);
  const toBlob = vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done, type) => {
    done(new Blob([new Uint8Array(blobSizes.shift() ?? 10)], { type }));
  });
  return { close, toBlob };
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("readImageFile", () => {
  it("keeps the proportions and never enlarges", () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(300, 200, 1600)).toEqual({ width: 300, height: 200 });
  });

  it("sends a small image untouched", async () => {
    const { toBlob, close } = browser(800, 600, []);
    expect(await readImageFile(image(3, "image/png"))).toBe("data:image/png;base64,AAAA");
    expect(toBlob).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
  });

  it("lowers the quality until a phone photo fits", async () => {
    const { toBlob } = browser(4032, 3024, [1_400_000, 3]);
    expect(await readImageFile(image(5_000_000))).toBe("data:image/jpeg;base64,AAAA");
    expect(toBlob).toHaveBeenCalledTimes(2);
  });

  it("explains unsupported and unreadable files in Vietnamese", async () => {
    await expect(readImageFile(image(3, "image/heic"))).rejects.toThrow("Chỉ hỗ trợ ảnh");
    await expect(readImageFile(image(0))).rejects.toThrow("rỗng");
    expect(imageFileMessage(new DOMException("decode"))).toBe("Không đọc được ảnh. Vui lòng chọn ảnh khác.");
  });
});
