/** Images at or under this size are sent as they are. */
const SKIP_BELOW_BYTES = 900 * 1024;
/** Target ceiling after compression; keeps uploads quick on mobile data. */
const TARGET_BYTES = 1.3 * 1024 * 1024;
const MAX_DIMENSION = 2000; // px on the longest side; keeps ID text legible
const QUALITIES = [0.85, 0.75, 0.65, 0.5];

/**
 * Shrinks a photo in the browser before upload (phone photos are often 3–8 MB),
 * so submissions upload quickly on slow connections. Returns the original
 * file if it's already small or the browser can't process it.
 */
export async function compressImage(file: File): Promise<File> {
  // PDFs and other non-images go up unchanged.
  if (!file.type.startsWith("image/") || file.size <= SKIP_BELOW_BYTES) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    let dimension = MAX_DIMENSION;
    let best: Blob | null = null;

    // Lower the quality first, then the resolution, until the image is small enough.
    for (let attempt = 0; attempt < 3 && (!best || best.size > TARGET_BYTES); attempt++) {
      const scale = Math.min(1, dimension / Math.max(bitmap.width, bitmap.height));
      const width = Math.round(bitmap.width * scale);
      const height = Math.round(bitmap.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.fillStyle = "#fff"; // transparent PNG areas would otherwise turn black in JPEG
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(bitmap, 0, 0, width, height);

      for (const quality of QUALITIES) {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
        if (blob && (!best || blob.size < best.size)) best = blob;
        if (best && best.size <= TARGET_BYTES) break;
      }
      dimension = Math.round(dimension * 0.7);
    }
    bitmap.close();

    if (!best || best.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]*$/, "") + ".jpg";
    return new File([best], name, { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;
  }
}
