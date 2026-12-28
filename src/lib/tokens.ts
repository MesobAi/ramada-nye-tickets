import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";

/** 256-bit URL-safe secret used for booking access links and ticket QR codes. */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Only hashes of tokens are stored in the database. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

// Unambiguous alphabet (no 0/O, 1/I/L) for human-readable codes.
const REFERENCE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomCode(length: number): string {
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += REFERENCE_ALPHABET[randomInt(REFERENCE_ALPHABET.length)];
  }
  return out;
}

/** e.g. RAM-7KQ2-M9XD */
export function generateBookingReference(): string {
  return `RAM-${randomCode(4)}-${randomCode(4)}`;
}

/** e.g. TKT-9F3K-7Q2M */
export function generateTicketCode(): string {
  return `TKT-${randomCode(4)}-${randomCode(4)}`;
}
