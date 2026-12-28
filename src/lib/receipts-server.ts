import "server-only";
import {
  MAX_RECEIPT_BYTES,
  receiptExtensionFor,
  type AllowedReceiptMime,
} from "./receipts";

export type ReceiptCheck =
  | { ok: true; mime: AllowedReceiptMime; extension: string; bytes: Uint8Array }
  | { ok: false; error: string };

/**
 * Detects the real file type from magic bytes. A browser-supplied Content-Type
 * is never trusted. Only JPEG, PNG, WebP and PDF receipts are accepted.
 */
export function detectReceiptMime(bytes: Uint8Array): AllowedReceiptMime | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    b.length >= 8 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47 &&
    b[4] === 0x0d &&
    b[5] === 0x0a &&
    b[6] === 0x1a &&
    b[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    b.length >= 12 &&
    b[0] === 0x52 && // R
    b[1] === 0x49 && // I
    b[2] === 0x46 && // F
    b[3] === 0x46 && // F
    b[8] === 0x57 && // W
    b[9] === 0x45 && // E
    b[10] === 0x42 && // B
    b[11] === 0x50 // P
  ) {
    return "image/webp";
  }
  if (
    b.length >= 5 &&
    b[0] === 0x25 && // %
    b[1] === 0x50 && // P
    b[2] === 0x44 && // D
    b[3] === 0x46 && // F
    b[4] === 0x2d // -
  ) {
    return "application/pdf";
  }
  return null;
}

/** Validates size + real file signature for an uploaded receipt. */
export async function inspectReceiptFile(file: File): Promise<ReceiptCheck> {
  if (!file || file.size === 0) {
    return { ok: false, error: "Attach your payment receipt (image or PDF)." };
  }
  if (file.size > MAX_RECEIPT_BYTES) {
    return {
      ok: false,
      error: "Receipt is too large. The maximum size is 5 MB.",
    };
  }
  const buffer = new Uint8Array(await file.arrayBuffer());
  const mime = detectReceiptMime(buffer);
  if (!mime) {
    return {
      ok: false,
      error: "Receipt must be a JPEG, PNG or WebP image, or a PDF file.",
    };
  }
  return { ok: true, mime, extension: receiptExtensionFor(mime), bytes: buffer };
}
