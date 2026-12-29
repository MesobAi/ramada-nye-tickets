import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getSupabaseServiceRoleKey } from "@/lib/supabase/server-config";

const PROOF_TTL_MS = 30 * 60 * 1000;
const RECEIPT_PATH_PATTERN = /^20\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/;

function getSigningSecret(): string {
  const serviceRoleKey = getSupabaseServiceRoleKey();
  if (!serviceRoleKey) {
    throw new Error("Server signing secret is not configured.");
  }
  return serviceRoleKey;
}

function signPayload(payload: string): string {
  return createHmac("sha256", getSigningSecret())
    .update(payload, "utf8")
    .digest("base64url");
}

/** Creates an HMAC-signed upload proof binding a storage path and MIME type. */
export function createReceiptProof(path: string, mime: string): string {
  const expiresAt = Date.now() + PROOF_TTL_MS;
  const payload = `${path}|${mime}|${expiresAt}`;
  const sig = signPayload(payload);
  return `${expiresAt}.${sig}`;
}

/** Verifies the path format, expiry, and HMAC signature of a direct upload proof. */
export function verifyReceiptProof(
  path: string,
  mime: string,
  proof: string,
): boolean {
  if (!RECEIPT_PATH_PATTERN.test(path)) return false;
  const dot = proof.indexOf(".");
  if (dot <= 0) return false;
  const expiresStr = proof.slice(0, dot);
  const sig = proof.slice(dot + 1);
  const expiresAt = Number(expiresStr);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;

  const expected = signPayload(`${path}|${mime}|${expiresStr}`);
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
