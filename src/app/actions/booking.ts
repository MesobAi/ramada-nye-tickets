"use server";

import { z } from "zod";
import {
  getTicketAvailability,
  LATE_REGISTRATION_STARTS_AT,
} from "@/lib/event";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { ALLOWED_RECEIPT_MIME_TYPES } from "@/lib/receipts";
import { inspectStoredReceipt } from "@/lib/receipts-server";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { RECEIPTS_BUCKET } from "@/lib/supabase/config";
import { isSupabaseConfigured } from "@/lib/supabase/server-config";
import {
  generateBookingReference,
  generateToken,
  hashToken,
} from "@/lib/tokens";
import { verifyReceiptProof } from "@/lib/upload-proof";
import {
  bookingFieldsSchema,
  flattenFieldErrors,
  type FieldErrors,
} from "@/lib/validation";

export type SubmitBookingResult =
  | { ok: true; reference: string; token: string }
  | {
      ok: false;
      error: string;
      retryable?: boolean;
      fieldErrors?: FieldErrors<ErrorFields>;
    };

type ErrorFields = Partial<Record<string, string>>;

function fail(
  error: string,
  fieldErrors?: ErrorFields,
  retryable = false,
): SubmitBookingResult {
  return { ok: false, error, retryable, fieldErrors };
}

const directReceiptSchema = z.object({
  receiptPath: z.string().trim().min(1).max(200),
  receiptMime: z.enum(ALLOWED_RECEIPT_MIME_TYPES),
  receiptProof: z.string().trim().min(10).max(300),
});

export async function submitBooking(
  formData: FormData,
): Promise<SubmitBookingResult> {
  // Honeypot: real customers never fill this hidden field.
  if (String(formData.get("website") ?? "").trim() !== "") {
    return fail("Your reservation could not be submitted. Please try again.");
  }

  const ip = await getClientIp();
  const ipLimit = checkRateLimit("booking-ip", ip, 15, 10 * 60 * 1000);
  if (!ipLimit.ok) {
    return fail(
      `Too many reservation attempts. Please wait ${ipLimit.retryAfterSeconds} seconds and try again.`,
      undefined,
      true,
    );
  }

  const rawQuantity = Number(formData.get("quantity") ?? 1);
  const rawAttendeeNames = formData
    .getAll("attendeeNames")
    .map((entry) => String(entry ?? ""));
  const attendeeNames =
    rawAttendeeNames.length > 0
      ? rawAttendeeNames
      : rawQuantity === 1
        ? [String(formData.get("fullName") ?? "")]
        : [];

  const parsed = bookingFieldsSchema.safeParse({
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    ticketSlug: String(formData.get("ticketSlug") ?? "early") || "early",
    quantity: String(formData.get("quantity") ?? ""),
    attendeeNames,
    referrerName: String(formData.get("referrerName") ?? ""),
    referrerPhone: String(formData.get("referrerPhone") ?? ""),
    paymentMethod: String(formData.get("paymentMethod") ?? ""),
    transactionReference: String(formData.get("transactionReference") ?? ""),
  });

  if (!parsed.success) {
    return fail(
      "Please check the highlighted fields and try again.",
      flattenFieldErrors<ErrorFields>(parsed.error.issues),
    );
  }
  const fields = parsed.data;

  // Per-identity rate limits (blocks flooding from one email/phone across IPs).
  const emailLimit = checkRateLimit(
    "booking-email",
    fields.email,
    5,
    15 * 60 * 1000,
  );
  if (!emailLimit.ok) {
    return fail(
      `Too many reservations for this email address. Please wait ${emailLimit.retryAfterSeconds} seconds and try again.`,
      undefined,
      true,
    );
  }
  const normalizedPhone = fields.phone.replace(/\D/g, "");
  const phoneLimit = checkRateLimit(
    "booking-phone",
    normalizedPhone,
    5,
    15 * 60 * 1000,
  );
  if (!phoneLimit.ok) {
    return fail(
      `Too many reservations for this phone number. Please wait ${phoneLimit.retryAfterSeconds} seconds and try again.`,
      undefined,
      true,
    );
  }

  const parsedReceipt = directReceiptSchema.safeParse({
    receiptPath: String(formData.get("receiptPath") ?? ""),
    receiptMime: String(formData.get("receiptMime") ?? ""),
    receiptProof: String(formData.get("receiptProof") ?? ""),
  });

  if (!parsedReceipt.success) {
    return fail("Attach your payment receipt.", {
      receipt: "Attach a clear photo or PDF of your payment receipt.",
    });
  }

  const { receiptPath, receiptMime, receiptProof } = parsedReceipt.data;
  if (!verifyReceiptProof(receiptPath, receiptMime, receiptProof)) {
    return fail(
      "Your receipt upload expired or could not be verified. Please attach your receipt and submit again.",
      { receipt: "Receipt upload expired or invalid. Please try again." },
      true,
    );
  }

  if (!isSupabaseConfigured()) {
    return fail(
      "Online reservations are not open yet. Please try again shortly or contact the organizer.",
      undefined,
      true,
    );
  }

  const supabase = getAdminSupabase();
  const cleanupReceipt = async () => {
    await supabase.storage.from(RECEIPTS_BUCKET).remove([receiptPath]);
  };

  // Verify the file uploaded directly to Supabase Storage via 32-byte range check.
  const storedCheck = await inspectStoredReceipt(receiptPath, receiptMime);
  if (!storedCheck.ok) {
    await cleanupReceipt();
    return fail(storedCheck.error, { receipt: storedCheck.error });
  }

  // ---- Server-side price + availability validation -------------------------
  // The browser only sends a ticket slug; the amount is always derived here
  // from the database row.
  const { data: ticket, error: ticketError } = await supabase
    .from("ticket_types")
    .select("id, slug, name, price_etb, sales_start_at, sales_end_at, is_active")
    .eq("slug", fields.ticketSlug)
    .maybeSingle();

  if (ticketError) {
    console.error("submitBooking ticket lookup:", ticketError.message);
    await cleanupReceipt();
    return fail(
      "We couldn't prepare your reservation. Please try again.",
      undefined,
      true,
    );
  }
  if (!ticket) {
    await cleanupReceipt();
    return fail("That ticket category is no longer available.", {
      ticketSlug: "This ticket category is no longer available.",
    });
  }

  const salesStartAt =
    ticket.sales_start_at ??
    (ticket.slug === "late" ? LATE_REGISTRATION_STARTS_AT : null);

  const availability = getTicketAvailability(
    {
      name: ticket.name,
      priceEtb: ticket.price_etb,
      salesStartAt,
      salesEndAt: ticket.sales_end_at,
      isActive: ticket.is_active,
    },
    new Date(),
  );
  if (!availability.available) {
    await cleanupReceipt();
    return fail(
      "This ticket category is not open for registration right now. Please choose another category.",
      { ticketSlug: "Not open for registration right now." },
    );
  }

  const { data: settings, error: settingsError } = await supabase
    .from("event_settings")
    .select("sales_enabled")
    .eq("id", 1)
    .maybeSingle();
  if (settingsError) {
    console.error("submitBooking settings lookup:", settingsError.message);
    await cleanupReceipt();
    return fail(
      "We couldn't prepare your reservation. Please try again.",
      undefined,
      true,
    );
  }
  if (settings && settings.sales_enabled === false) {
    await cleanupReceipt();
    return fail("Ticket sales are currently paused. Please try again later.");
  }

  const totalEtb: number = ticket.price_etb * fields.quantity;

  // ---- Create booking (unique reference + access token) --------------------
  let bookingId: string | null = null;
  let reference = "";
  let accessToken = "";

  for (let attempt = 0; attempt < 5 && !bookingId; attempt += 1) {
    const candidateReference = generateBookingReference();
    const candidateToken = generateToken();
    const { data: inserted, error: insertError } = await supabase
      .from("bookings")
      .insert({
        reference: candidateReference,
        access_token_hash: hashToken(candidateToken),
        customer_name: fields.fullName,
        customer_email: fields.email,
        customer_phone: fields.phone,
        ticket_type_id: ticket.id,
        ticket_type_name: ticket.name,
        unit_price_etb: ticket.price_etb,
        quantity: fields.quantity,
        total_etb: totalEtb,
        attendee_names: fields.attendeeNames,
        referrer_name: fields.referrerName || null,
        referrer_phone: fields.referrerPhone || null,
        status: "pending_verification",
      })
      .select("id")
      .single();

    if (!insertError && inserted) {
      bookingId = inserted.id;
      reference = candidateReference;
      accessToken = candidateToken;
      break;
    }
    if (insertError && insertError.code !== "23505") {
      console.error("submitBooking booking insert:", insertError.message);
      break;
    }
  }

  if (!bookingId) {
    await cleanupReceipt();
    return fail(
      "We couldn't create your reservation. Please try again.",
      undefined,
      true,
    );
  }

  // ---- Create the pending payment record -----------------------------------
  const { error: paymentError } = await supabase.from("payments").insert({
    booking_id: bookingId,
    method: fields.paymentMethod,
    amount_etb: totalEtb,
    transaction_reference: fields.transactionReference,
    receipt_path: receiptPath,
    receipt_mime: storedCheck.mime,
    status: "pending",
  });

  if (paymentError) {
    console.error("submitBooking payment insert:", paymentError.message);
    // Roll back the partial reservation + uploaded receipt.
    await supabase.from("bookings").delete().eq("id", bookingId);
    await cleanupReceipt();

    if (paymentError.code === "23505") {
      return fail(
        "This transaction reference has already been submitted. If you paid for a separate reservation, please use its own transaction reference.",
        {
          transactionReference:
            "This transaction reference has already been used for another reservation.",
        },
      );
    }
    return fail(
      "We couldn't record your payment. Please try again.",
      undefined,
      true,
    );
  }

  return { ok: true, reference, token: accessToken };
}
