/**
 * Shrink large phone photos in the browser before upload. A 6-12 MB camera
 * photo usually becomes a few hundred KB, which is what keeps uploads from
 * timing out. Falls back to the original file whenever anything goes wrong.
 */
const MAX_EDGE = 1920;
const QUALITY = 0.82;
const SKIP_BELOW_BYTES = 800 * 1024;

export async function compressImage(file: File): Promise<File> {
  // GIFs may be animated, so they are sent unchanged.
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size < SKIP_BELOW_BYTES) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#fff"; // JPEG has no transparency
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}
