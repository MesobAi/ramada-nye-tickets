"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { fromEatInputValue } from "@/lib/event";
import { getAdminSupabase } from "@/lib/supabase/admin";

type ActionResult<T = void> =
  | ({ ok: true } & (T extends void ? object : { data: T }))
  | { ok: false; error: string };

const uuidSchema = z.string().uuid("Invalid identifier.");

function mapRpcError(message: string): string {
  if (message.includes("PAYMENT_ALREADY_APPROVED")) return "This payment has already been approved.";
  if (message.includes("PAYMENT_ALREADY_REJECTED")) return "This payment has already been rejected.";
  if (message.includes("PAYMENT_AMOUNT_MISMATCH")) return "Payment amount does not match the booking total.";
  if (message.includes("DUPLICATE_TRANSACTION_REFERENCE")) return "This transaction reference has already been used.";
  if (message.includes("TICKETS_ALREADY_ISSUED")) return "Tickets have already been issued for this booking.";
  if (message.includes("REJECTION_REASON_REQUIRED")) return "Enter a rejection reason (at least 3 characters).";
  if (message.includes("ADMIN_NOT_AUTHORIZED")) return "You are not authorized to perform this action.";
  if (message.includes("BOOKING_ALREADY_CONFIRMED")) return "This booking is already confirmed.";
  if (message.includes("BOOKING_CANCELLED")) return "This booking has been cancelled.";
  return message || "Action failed. Please try again.";
}

export async function approvePaymentAction(
  paymentId: string,
  note?: string,
): Promise<ActionResult<{ bookingReference: string; ticketsIssued: number }>> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "Unauthorized. Please sign in again." };
  }

  const parsedId = uuidSchema.safeParse(paymentId);
  if (!parsedId.success) return { ok: false, error: "Invalid payment ID." };

  const cleanNote = (note ?? "").trim().slice(0, 500);

  const { data, error } = await getAdminSupabase().rpc("approve_payment", {
    p_payment_id: parsedId.data,
    p_admin_id: admin.id,
    p_note: cleanNote || null,
  });

  if (error) {
    console.error("approvePaymentAction:", error.message);
    return { ok: false, error: mapRpcError(error.message) };
  }

  revalidatePath("/admin");
  return {
    ok: true,
    data: {
      bookingReference: String(data?.bookingReference ?? ""),
      ticketsIssued: Number(data?.ticketsIssued ?? 0),
    },
  };
}

export async function rejectPaymentAction(
  paymentId: string,
  reason: string,
): Promise<ActionResult<{ bookingReference: string }>> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "Unauthorized. Please sign in again." };
  }

  const parsedId = uuidSchema.safeParse(paymentId);
  if (!parsedId.success) return { ok: false, error: "Invalid payment ID." };

  const cleanReason = reason.trim();
  if (cleanReason.length < 3) {
    return { ok: false, error: "Please enter a rejection reason (at least 3 characters)." };
  }
  if (cleanReason.length > 500) {
    return { ok: false, error: "Rejection reason must be under 500 characters." };
  }

  const { data, error } = await getAdminSupabase().rpc("reject_payment", {
    p_payment_id: parsedId.data,
    p_admin_id: admin.id,
    p_reason: cleanReason,
  });

  if (error) {
    console.error("rejectPaymentAction:", error.message);
    return { ok: false, error: mapRpcError(error.message) };
  }

  revalidatePath("/admin");
  return {
    ok: true,
    data: {
      bookingReference: String(data?.bookingReference ?? ""),
    },
  };
}

export type CheckInResponse = {
  result: "admitted" | "already_used" | "invalid" | "void";
  ticketCode?: string;
  reservationNumber?: number | null;
  attendeeName?: string;
  ticketType?: string;
  attendeeIndex?: number;
  bookingReference?: string;
  bookingQuantity?: number;
  customerName?: string;
  checkedInAt?: string | null;
};

/**
 * Atomic ticket check-in via SQL RPC `check_in_ticket`.
 * Accepts either the raw QR token OR a human-readable ticket code (TKT-...).
 */
export async function checkInTicketAction(
  rawInput: string,
): Promise<ActionResult<CheckInResponse>> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "Unauthorized. Please sign in again." };
  }

  const value = rawInput.trim();
  if (!value || value.length > 256) {
    return { ok: false, error: "Enter a valid ticket code or scan a QR code." };
  }

  const supabase = getAdminSupabase();
  let token = value;

  // Allow manual entry by human-readable ticket code (e.g. TKT-AB123-CD456)
  if (/^TKT-/i.test(value)) {
    const normalizedCode = value.toUpperCase();
    if (!/^TKT-[A-Z0-9]{4,8}-[A-Z0-9]{4,8}$/.test(normalizedCode)) {
      await supabase.from("check_ins").insert({
        ticket_code: normalizedCode.slice(0, 32),
        result: "invalid",
        scanned_by: admin.id,
        note: "Malformed manual ticket code",
      });
      revalidatePath("/admin");
      return { ok: true, data: { result: "invalid", ticketCode: normalizedCode } };
    }
    const { data: match } = await supabase
      .from("tickets")
      .select("qr_token")
      .eq("ticket_code", normalizedCode)
      .maybeSingle();
    if (!match?.qr_token) {
      await supabase.from("check_ins").insert({
        ticket_code: normalizedCode,
        result: "invalid",
        scanned_by: admin.id,
        note: "Manual ticket code not found",
      });
      revalidatePath("/admin");
      return { ok: true, data: { result: "invalid", ticketCode: normalizedCode } };
    }
    token = match.qr_token;
  }

  const { data, error } = await supabase.rpc("check_in_ticket", {
    p_token: token,
    p_admin_id: admin.id,
  });

  if (error) {
    console.error("checkInTicketAction:", error.message);
    return { ok: false, error: mapRpcError(error.message) };
  }

  revalidatePath("/admin");
  return {
    ok: true,
    data: {
      result: data?.result ?? "invalid",
      ticketCode: data?.ticket?.ticketCode,
      reservationNumber: data?.ticket?.reservationNumber ?? null,
      attendeeName: data?.ticket?.attendeeName,
      ticketType: data?.ticket?.ticketType,
      attendeeIndex: data?.ticket?.attendeeIndex,
      bookingReference: data?.bookingReference,
      bookingQuantity: data?.bookingQuantity,
      customerName: data?.customer?.name,
      checkedInAt: data?.ticket?.checkedInAt ?? null,
    },
  };
}

export async function revokeTicketAction(
  ticketId: string,
): Promise<ActionResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "Unauthorized. Please sign in again." };
  }

  const parsedId = uuidSchema.safeParse(ticketId);
  if (!parsedId.success) return { ok: false, error: "Invalid ticket ID." };

  const supabase = getAdminSupabase();
  const { data: updated, error } = await supabase
    .from("tickets")
    .update({
      status: "void",
      voided_at: new Date().toISOString(),
    })
    .eq("id", parsedId.data)
    .eq("status", "valid")
    .select("id, ticket_code")
    .maybeSingle();

  if (error) {
    console.error("revokeTicketAction:", error.message);
    return { ok: false, error: error.message };
  }
  if (!updated) {
    return {
      ok: false,
      error: "Ticket could not be revoked (it may already be checked in or voided).",
    };
  }

  await supabase.from("check_ins").insert({
    ticket_id: updated.id,
    ticket_code: updated.ticket_code,
    result: "void",
    scanned_by: admin.id,
    note: `Ticket revoked by ${admin.email}`,
  });

  revalidatePath("/admin");
  return { ok: true };
}

const eventSettingsSchema = z.object({
  eventName: z.string().trim().min(2).max(120),
  organizer: z.string().trim().min(2).max(120),
  venue: z.string().trim().min(2).max(160),
  startsAtLocal: z.string().trim().min(1),
  endsAtLocal: z.string().trim().min(1),
  salesEnabled: z.boolean(),
  cbeAccountName: z.string().trim().max(120),
  cbeAccountNumber: z.string().trim().max(80),
  cbeInstructions: z.string().trim().max(600),
  telebirrAccountName: z.string().trim().max(120),
  telebirrNumber: z.string().trim().max(80),
  telebirrInstructions: z.string().trim().max(600),
});

export async function updateEventSettingsAction(
  input: z.input<typeof eventSettingsSchema>,
): Promise<ActionResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = eventSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please check all event settings fields." };
  }

  const startsAt = fromEatInputValue(parsed.data.startsAtLocal);
  const endsAt = fromEatInputValue(parsed.data.endsAtLocal);
  if (!startsAt || !endsAt || new Date(endsAt) <= new Date(startsAt)) {
    return { ok: false, error: "End time must be after start time." };
  }

  const { error } = await getAdminSupabase()
    .from("event_settings")
    .update({
      event_name: parsed.data.eventName,
      organizer: parsed.data.organizer,
      venue: parsed.data.venue,
      starts_at: startsAt,
      ends_at: endsAt,
      sales_enabled: parsed.data.salesEnabled,
      cbe_account_name: parsed.data.cbeAccountName,
      cbe_account_number: parsed.data.cbeAccountNumber,
      cbe_instructions: parsed.data.cbeInstructions,
      telebirr_account_name: parsed.data.telebirrAccountName,
      telebirr_number: parsed.data.telebirrNumber,
      telebirr_instructions: parsed.data.telebirrInstructions,
      updated_by: admin.id,
    })
    .eq("id", 1);

  if (error) {
    console.error("updateEventSettingsAction:", error.message);
    return { ok: false, error: error.message };
  }

  updateTag("public-event-data");
  revalidatePath("/");
  revalidatePath("/admin");
  return { ok: true };
}

const ticketTypeSchema = z.object({
  id: z.string().uuid(),
  priceEtb: z.number().int().min(0).max(1000000),
  isActive: z.boolean(),
  note: z.string().trim().max(120).nullable(),
  salesStartLocal: z.string().trim(),
  salesEndLocal: z.string().trim(),
});

export async function updateTicketTypeAction(
  input: z.input<typeof ticketTypeSchema>,
): Promise<ActionResult> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = ticketTypeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid ticket category settings." };
  }

  const salesStartAt = parsed.data.salesStartLocal
    ? fromEatInputValue(parsed.data.salesStartLocal)
    : null;
  const salesEndAt = parsed.data.salesEndLocal
    ? fromEatInputValue(parsed.data.salesEndLocal)
    : null;

  if (salesStartAt && salesEndAt && new Date(salesEndAt) <= new Date(salesStartAt)) {
    return { ok: false, error: "Sales end must be after sales start." };
  }

  const { error } = await getAdminSupabase()
    .from("ticket_types")
    .update({
      price_etb: parsed.data.priceEtb,
      is_active: parsed.data.isActive,
      note: parsed.data.note || null,
      sales_start_at: salesStartAt,
      sales_end_at: salesEndAt,
    })
    .eq("id", parsed.data.id);

  if (error) {
    console.error("updateTicketTypeAction:", error.message);
    return { ok: false, error: error.message };
  }

  updateTag("public-event-data");
  revalidatePath("/");
  revalidatePath("/admin");
  return { ok: true };
}
