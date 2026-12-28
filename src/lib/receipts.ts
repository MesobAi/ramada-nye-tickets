/** Shared receipt constraints (safe for client and server). */

export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_RECEIPT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export type AllowedReceiptMime = (typeof ALLOWED_RECEIPT_MIME_TYPES)[number];

/** Value for the HTML file input `accept` attribute. */
export const RECEIPT_ACCEPT_ATTR =
  "image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf";

export function isAllowedReceiptMime(type: string): type is AllowedReceiptMime {
  return (ALLOWED_RECEIPT_MIME_TYPES as readonly string[]).includes(type);
}

export function receiptExtensionFor(mime: AllowedReceiptMime): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "application/pdf":
      return "pdf";
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
