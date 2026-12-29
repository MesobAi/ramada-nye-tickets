import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  ALLOWED_RECEIPT_MIME_TYPES,
  MAX_RECEIPT_BYTES,
  receiptExtensionFor,
} from "@/lib/receipts";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { RECEIPTS_BUCKET } from "@/lib/supabase/config";
import { isSupabaseConfigured } from "@/lib/supabase/server-config";
import { createReceiptProof } from "@/lib/upload-proof";

const requestSchema = z.object({
  mime: z.enum(ALLOWED_RECEIPT_MIME_TYPES, {
    error: "Receipt must be a JPEG, PNG or WebP image, or a PDF file.",
  }),
  size: z
    .number()
    .int()
    .min(1, "Attach your payment receipt (image or PDF).")
    .max(MAX_RECEIPT_BYTES, "Receipt is too large. The maximum size is 5 MB."),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Online reservations are not open yet. Please try again shortly.",
      },
      { status: 503 },
    );
  }

  const ip = await getClientIp();
  const rl = checkRateLimit("upload", ip, 20, 10 * 60 * 1000);
  if (!rl.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many upload attempts. Please wait ${rl.retryAfterSeconds} seconds and try again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid upload request." },
      { status: 400 },
    );
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid receipt file.";
    return NextResponse.json({ ok: false, error: firstIssue }, { status: 400 });
  }

  const { mime } = parsed.data;
  const path = `${new Date().getUTCFullYear()}/${randomUUID()}.${receiptExtensionFor(mime)}`;

  const { data, error } = await getAdminSupabase()
    .storage.from(RECEIPTS_BUCKET)
    .createSignedUploadUrl(path);

  if (error || !data?.signedUrl || !data?.token) {
    console.error("createSignedUploadUrl:", error?.message);
    return NextResponse.json(
      {
        ok: false,
        error: "Could not prepare receipt upload. Please try again.",
      },
      { status: 500 },
    );
  }

  const proof = createReceiptProof(path, mime);

  return NextResponse.json(
    {
      ok: true,
      path: data.path,
      token: data.token,
      signedUrl: data.signedUrl,
      proof,
    },
    { status: 200 },
  );
}
