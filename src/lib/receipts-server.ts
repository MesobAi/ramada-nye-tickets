import "server-only";
import {
  MAX_RECEIPT_BYTES,
  receiptExtensionFor,
  type AllowedReceiptMime,
} from "./receipts";
import { getAdminSupabase } from "./supabase/admin";
import { RECEIPTS_BUCKET } from "./supabase/config";

export type ReceiptCheck =
  | { ok: true; mime: AllowedReceiptMime; extension: string; bytes: Uint8Array }
  | { ok: false; error: string };

export type StoredReceiptCheck =
  | { ok: true; mime: AllowedReceiptMime; size: number }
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

/**
 * Verifies a receipt that was uploaded directly from the browser to the
 * private Supabase Storage bucket using only a 32-byte HTTP Range fetch,
 * checking both true file size (via Content-Range) and magic bytes.
 */
export async function inspectStoredReceipt(
  path: string,
  expectedMime: AllowedReceiptMime,
): Promise<StoredReceiptCheck> {
  const supabase = getAdminSupabase();
  const { data, error } = await supabase.storage
    .from(RECEIPTS_BUCKET)
    .createSignedUrl(path, 60);

  if (error || !data?.signedUrl) {
    return {
      ok: false,
      error: "We couldn't verify your uploaded receipt. Please attach it again.",
    };
  }

  let res: Response;
  try {
    res = await fetch(data.signedUrl, {
      headers: { Range: "bytes=0-31" },
      cache: "no-store",
    });
  } catch (err) {
    console.error("inspectStoredReceipt fetch:", err);
    return {
      ok: false,
      error: "We couldn't verify your uploaded receipt. Please try again.",
    };
  }

  if (!res.ok) {
    return {
      ok: false,
      error: "Uploaded receipt could not be found. Please attach your receipt and try again.",
    };
  }

  let totalSize: number | null = null;
  if (res.status === 206) {
    const contentRange = res.headers.get("content-range") ?? "";
    const match = /^bytes\s+\d+-\d+\/(\d+)$/i.exec(contentRange.trim());
    if (match) {
      totalSize = Number(match[1]);
    }
  } else {
    const contentLength = res.headers.get("content-length");
    if (contentLength) {
      const parsedLength = Number(contentLength);
      if (Number.isFinite(parsedLength)) {
        if (parsedLength > MAX_RECEIPT_BYTES) {
          return {
            ok: false,
            error: "Receipt is too large. The maximum size is 5 MB.",
          };
        }
        totalSize = parsedLength;
      }
    }
  }

  const bytes = new Uint8Array(await res.arrayBuffer());
  if (totalSize === null) totalSize = bytes.length;

  if (totalSize <= 0) {
    return { ok: false, error: "Attach your payment receipt (image or PDF)." };
  }
  if (totalSize > MAX_RECEIPT_BYTES) {
    return {
      ok: false,
      error: "Receipt is too large. The maximum size is 5 MB.",
    };
  }

  const detectedMime = detectReceiptMime(bytes);
  if (!detectedMime || detectedMime !== expectedMime) {
    return {
      ok: false,
      error: "Receipt must be a JPEG, PNG or WebP image, or a PDF file.",
    };
  }

  return { ok: true, mime: detectedMime, size: totalSize };
}
