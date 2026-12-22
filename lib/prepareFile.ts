/** Claude scales larger images down anyway, so shrinking first saves upload time. */
const MAX_IMAGE_EDGE = 1568;
const THUMB_EDGE = 160;

async function drawScaled(file: File, maxEdge: number, quality: number): Promise<Blob | null> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) return null;
  // JPEG has no transparency, so transparent areas become white.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** Shrinks large photos and makes a small preview. Other files pass through unchanged. */
export async function prepareImage(file: File): Promise<{ file: File; thumb?: string }> {
  try {
    const bitmap = await createImageBitmap(file);
    const tooBig = Math.max(bitmap.width, bitmap.height) > MAX_IMAGE_EDGE || file.size > 3 * 1024 * 1024;
    bitmap.close();
    const thumbBlob = await drawScaled(file, THUMB_EDGE, 0.7);
    const thumb = thumbBlob ? await toDataUrl(thumbBlob) : undefined;
    // Animated GIFs would lose their animation, so they are sent as they are.
    if (!tooBig || file.type === "image/gif") return { file, thumb };
    const smaller = await drawScaled(file, MAX_IMAGE_EDGE, 0.86);
    if (!smaller) return { file, thumb };
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return { file: new File([smaller], name, { type: "image/jpeg" }), thumb };
  } catch {
    return { file };
  }
}
