"use server";

import { randomUUID } from "node:crypto";
import {
  bookingFieldsSchema,
  flattenFieldErrors,
  type FieldErrors,
} from "@/lib/validation";
import { inspectReceiptFile } from "@/lib/receipts-server";
import { isSupabaseConfigured, RECEIPTS_BUCKET } from "@/lib/supabase/config";
import { getAdminSupabase } from "@/lib/supabase/admin";
import {
  generateBookingReference,
  generateToken,
  hashToken,
} from "@/lib/tokens";
import { getTicketAvailability } from "@/lib/event";

export type SubmitBookingResult =
  | { ok: true; reference: string; token: string }
  | {
      ok: false;
      error: string;
      fieldErrors?: FieldErrors<ErrorFields>;
    };

type ErrorFields = Partial<Record<string, string>>;

function fail(error: string, fieldErrors?: ErrorFields): SubmitBookingResult {
  return { ok: false, error, fieldErrors };
}

export async function submitBooking(
  formData: FormData,
): Promise<SubmitBookingResult> {
  // Honeypot: real customers never fill this hidden field.
  if (String(formData.get("website") ?? "").trim() !== "") {
    return fail("Your reservation could not be submitted. Please try again.");
  }

  const parsed = bookingFieldsSchema.safeParse({
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    ticketSlug: String(formData.get("ticketSlug") ?? ""),
    quantity: String(formData.get("quantity") ?? ""),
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

  const receiptEntry = formData.get("receipt");
  if (!(receiptEntry instanceof File)) {
    return fail("Attach your payment receipt.", {
      receipt: "Attach a clear photo or PDF of your payment receipt.",
    });
  }
  const receipt = await inspectReceiptFile(receiptEntry);
  if (!receipt.ok) {
    return fail(receipt.error, { receipt: receipt.error });
  }

  if (!isSupabaseConfigured()) {
    return fail(
      "Online reservations are not open yet. Please try again shortly or contact the organizer.",
    );
  }

  const supabase = getAdminSupabase();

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
    return fail("We couldn't prepare your reservation. Please try again.");
  }
  if (!ticket) {
    return fail("That ticket category is no longer available.", {
      ticketSlug: "This ticket category is no longer available.",
    });
  }

  const availability = getTicketAvailability(
    {
      name: ticket.name,
      priceEtb: ticket.price_etb,
      salesStartAt: ticket.sales_start_at,
      salesEndAt: ticket.sales_end_at,
      isActive: ticket.is_active,
    },
    new Date(),
  );
  if (!availability.available) {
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
    return fail("We couldn't prepare your reservation. Please try again.");
  }
  if (settings && settings.sales_enabled === false) {
    return fail("Ticket sales are currently paused. Please try again later.");
  }

  const totalEtb: number = ticket.price_etb * fields.quantity;

  // ---- Store the receipt in the PRIVATE Supabase Storage bucket ------------
  const receiptPath = `${new Date().getUTCFullYear()}/${randomUUID()}.${receipt.extension}`;
  const { error: uploadError } = await supabase.storage
    .from(RECEIPTS_BUCKET)
    .upload(receiptPath, receipt.bytes, {
      contentType: receipt.mime,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    console.error("submitBooking receipt upload:", uploadError.message);
    return fail(
      "We couldn't store your receipt. Please check the file and try again.",
      { receipt: "Upload failed. Please try again." },
    );
  }

  const cleanupReceipt = async () => {
    await supabase.storage.from(RECEIPTS_BUCKET).remove([receiptPath]);
  };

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
    return fail("We couldn't create your reservation. Please try again.");
  }

  // ---- Create the pending payment record -----------------------------------
  const { error: paymentError } = await supabase.from("payments").insert({
    booking_id: bookingId,
    method: fields.paymentMethod,
    amount_etb: totalEtb,
    transaction_reference: fields.transactionReference,
    receipt_path: receiptPath,
    receipt_mime: receipt.mime,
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
    return fail("We couldn't record your payment. Please try again.");
  }

  return { ok: true, reference, token: accessToken };
}
