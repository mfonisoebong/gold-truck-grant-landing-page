import { MAX_CV_BYTES } from "../../lib/validation.ts";

/**
 * Server-side upload limits. Images are shrunk in the browser first (see
 * src/lib/compress-image.ts), so they arrive far below what the form lets people pick.
 * Worst case per request: 1.5 MB selfie + 2.5 MB CV, under Vercel's 4.5 MB body limit.
 */
export const MAX_UPLOAD_IMAGE_BYTES = 1.5 * 1024 * 1024;
export { MAX_CV_BYTES };
export const MAX_REQUEST_BYTES = 4.25 * 1024 * 1024;

const startsWith = (buf: Uint8Array, bytes: number[], offset = 0) =>
  buf.length >= offset + bytes.length && bytes.every((b, i) => buf[offset + i] === b);

/**
 * Detects the real type of an upload from its first bytes, so a file's
 * declared MIME type or extension can't be used to smuggle in something else.
 */
export function sniffMime(buf: Uint8Array): string | null {
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(buf, [0x52, 0x49, 0x46, 0x46]) && startsWith(buf, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  if (startsWith(buf, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf"; // %PDF-
  if (startsWith(buf, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return "application/msword"; // OLE2 (.doc)
  if (startsWith(buf, [0x50, 0x4b, 0x03, 0x04])) {
    // .docx is a zip; its entries live under word/.
    const head = Buffer.from(buf.subarray(0, Math.min(buf.length, 64 * 1024))).toString("latin1");
    if (head.includes("word/")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  return null;
}

export const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

/** Keeps a readable, Telegram-safe filename with an extension matching the real type. */
export function safeFilename(name: string, mime: string, fallback: string): string {
  const base = name
    .replace(/\.[^.]*$/, "")
    .replace(/[^\p{L}\p{N} _.-]/gu, "")
    .replace(/^[.\s]+/, "")
    .trim()
    .slice(0, 60);
  return `${base || fallback}.${EXTENSIONS[mime] ?? "bin"}`;
}
