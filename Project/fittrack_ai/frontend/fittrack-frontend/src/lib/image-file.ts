/** Formats every upload endpoint accepts. */
export const IMAGE_FILE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];

const MAX_BYTES = 1_000_000;
const MAX_EDGE = 1600;
const QUALITIES = [0.88, 0.78, 0.66, 0.5];

/** Its message is meant for the user. */
export class ImageFileError extends Error {}

export function imageFileMessage(error: unknown): string {
  return error instanceof ImageFileError ? error.message : "Không đọc được ảnh. Vui lòng chọn ảnh khác.";
}

/** Size that fits inside a square of `edge`, never enlarged. */
export function fitWithin(width: number, height: number, edge: number) {
  const scale = Math.min(1, edge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Reads a picked image as a data URI small enough for the server. A phone photo is several megabytes, so it is
 * scaled down here instead of asking the user to shrink it; an image that already fits is sent untouched.
 */
export async function readImageFile(file: File): Promise<string> {
  if (!IMAGE_FILE_TYPES.includes(file.type)) throw new ImageFileError("Chỉ hỗ trợ ảnh PNG, JPEG, WebP, GIF hoặc AVIF.");
  if (file.size === 0) throw new ImageFileError("File ảnh rỗng. Vui lòng chọn ảnh khác.");
  if (typeof createImageBitmap !== "function") {
    if (file.size > MAX_BYTES) throw new ImageFileError("Ảnh phải có dung lượng tối đa 1 MB.");
    return readAsDataUri(file);
  }

  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    if (file.size <= MAX_BYTES && Math.max(bitmap.width, bitmap.height) <= MAX_EDGE) return await readAsDataUri(file);
    for (const edge of [MAX_EDGE, MAX_EDGE / 2]) {
      const canvas = document.createElement("canvas");
      Object.assign(canvas, fitWithin(bitmap.width, bitmap.height, edge));
      const context = canvas.getContext("2d");
      if (!context) break;
      // JPEG has no transparency; without this a transparent PNG turns black.
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of QUALITIES) {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
        if (blob && blob.size <= MAX_BYTES) return await readAsDataUri(blob);
      }
    }
    throw new ImageFileError("Ảnh quá lớn, không thu nhỏ được. Vui lòng chọn ảnh khác.");
  } finally {
    bitmap.close();
  }
}

function readAsDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
