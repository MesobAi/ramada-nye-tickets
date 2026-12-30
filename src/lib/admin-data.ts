import "server-only";
import { requireAdmin } from "./auth";
import { getAdminSupabase } from "./supabase/admin";
import { RECEIPTS_BUCKET } from "./supabase/config";

export type AdminBookingRow = {
  id: string;
  reference: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  ticket_type_id: string;
  ticket_type_name: string;
  unit_price_etb: number;
  quantity: number;
  total_etb: number;
  referrer_name: string | null;
  referrer_phone: string | null;
  status: "pending_verification" | "confirmed" | "rejected" | "cancelled";
  created_at: string;
  updated_at: string;
};

export type AdminPaymentRow = {
  id: string;
  booking_id: string;
  method: "cbe" | "telebirr";
  amount_etb: number;
  transaction_reference: string;
  receipt_path: string;
  receipt_mime: string;
  receipt_signed_url: string | null;
  status: "pending" | "approved" | "rejected";
  submitted_at: string;
  verified_by: string | null;
  verified_by_name: string | null;
  verified_at: string | null;
  admin_note: string | null;
  booking: {
    reference: string;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    ticket_type_name: string;
    quantity: number;
    total_etb: number;
    status: string;
  } | null;
};

export type AdminTicketRow = {
  id: string;
  booking_id: string;
  ticket_type_id: string;
  ticket_type_name: string;
  ticket_code: string;
  reservation_number: number | null;
  attendee_name: string | null;
  attendee_index: number;
  status: "valid" | "checked_in" | "void";
  issued_at: string;
  checked_in_at: string | null;
  checked_in_by: string | null;
  voided_at: string | null;
  booking_reference: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
};

export type AdminCheckInRow = {
  id: string;
  ticket_id: string | null;
  ticket_code: string | null;
  result: "admitted" | "already_used" | "invalid" | "void";
  scanned_by: string | null;
  scanned_by_name: string | null;
  scanned_at: string;
  note: string | null;
};

export type AdminEventSettings = {
  id: number;
  event_name: string;
  organizer: string;
  venue: string;
  starts_at: string;
  ends_at: string;
  description: string;
  sales_enabled: boolean;
  cbe_account_name: string;
  cbe_account_number: string;
  cbe_instructions: string;
  telebirr_account_name: string;
  telebirr_number: string;
  telebirr_instructions: string;
  updated_at: string;
};

export type AdminTicketType = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_etb: number;
  note: string | null;
  sales_start_at: string | null;
  sales_end_at: string | null;
  is_active: boolean;
  sort_order: number;
};

export type AdminCustomerSummary = {
  key: string;
  name: string;
  email: string;
  phone: string;
  bookingCount: number;
  ticketCount: number;
  totalConfirmedEtb: number;
  lastBookingAt: string;
  bookings: AdminBookingRow[];
};

export type AdminReferrerSummary = {
  key: string;
  name: string;
  phone: string;
  approvedAttendees: number;
  confirmedBookings: number;
  totalBookings: number;
  verifiedRevenueEtb: number;
};

export type AdminDashboardData = {
  stats: {
    totalBookings: number;
    confirmedBookings: number;
    totalTicketsSold: number;
    verifiedRevenueEtb: number;
    pendingPayments: number;
    approvedPayments: number;
    rejectedPayments: number;
    checkedInAttendees: number;
    categoryBreakdown: Array<{ name: string; bookings: number; tickets: number; revenueEtb: number }>;
    paymentMethodBreakdown: Array<{ method: string; count: number; totalEtb: number }>;
  };
  bookings: AdminBookingRow[];
  payments: AdminPaymentRow[];
  tickets: AdminTicketRow[];
  customers: AdminCustomerSummary[];
  referrers: AdminReferrerSummary[];
  checkIns: AdminCheckInRow[];
  settings: AdminEventSettings | null;
  ticketTypes: AdminTicketType[];
};

function normalizeReferrerPhoneKey(phone: string | null | undefined): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("251") && digits.length === 12) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

/**
 * Loads all admin dashboard data server-side after confirming active admin auth.
 * Uses the service-role client ONLY after `requireAdmin()` succeeds.
 */
export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  await requireAdmin();
  const supabase = getAdminSupabase();

  const [
    adminsRes,
    bookingsRes,
    paymentsRes,
    ticketsRes,
    checkInsRes,
    settingsRes,
    ticketTypesRes,
  ] = await Promise.all([
    supabase.from("admin_users").select("id, full_name, email"),
    supabase
      .from("bookings")
      .select(
        "id, reference, customer_name, customer_email, customer_phone, ticket_type_id, ticket_type_name, unit_price_etb, quantity, total_etb, referrer_name, referrer_phone, status, created_at, updated_at",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("payments")
      .select(
        "id, booking_id, method, amount_etb, transaction_reference, receipt_path, receipt_mime, status, submitted_at, verified_by, verified_at, admin_note",
      )
      .order("submitted_at", { ascending: false }),
    supabase
      .from("tickets")
      .select(
        "id, booking_id, ticket_type_id, ticket_type_name, ticket_code, reservation_number, attendee_name, attendee_index, status, issued_at, checked_in_at, checked_in_by, voided_at",
      )
      .order("issued_at", { ascending: false }),
    supabase
      .from("check_ins")
      .select("id, ticket_id, ticket_code, result, scanned_by, scanned_at, note")
      .order("scanned_at", { ascending: false })
      .limit(200),
    supabase
      .from("event_settings")
      .select(
        "id, event_name, organizer, venue, starts_at, ends_at, description, sales_enabled, cbe_account_name, cbe_account_number, cbe_instructions, telebirr_account_name, telebirr_number, telebirr_instructions, updated_at",
      )
      .eq("id", 1)
      .maybeSingle(),
    supabase
      .from("ticket_types")
      .select(
        "id, slug, name, description, price_etb, note, sales_start_at, sales_end_at, is_active, sort_order",
      )
      .order("sort_order", { ascending: true }),
  ]);

  const adminNameById = new Map<string, string>();
  for (const a of adminsRes.data ?? []) {
    adminNameById.set(a.id, a.full_name || a.email);
  }

  const bookings = (bookingsRes.data ?? []) as AdminBookingRow[];
  const bookingById = new Map<string, AdminBookingRow>();
  for (const b of bookings) bookingById.set(b.id, b);

  // Sign receipt URLs (15 min expiry) for private bucket viewing
  const rawPayments = paymentsRes.data ?? [];
  const receiptPaths = rawPayments
    .map((p) => p.receipt_path)
    .filter((p): p is string => Boolean(p));

  const signedUrlByPath = new Map<string, string>();
  if (receiptPaths.length > 0) {
    const { data: signed } = await supabase.storage
      .from(RECEIPTS_BUCKET)
      .createSignedUrls(receiptPaths, 900);
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) {
        signedUrlByPath.set(item.path, item.signedUrl);
      }
    }
  }

  const payments: AdminPaymentRow[] = rawPayments.map((p) => {
    const b = bookingById.get(p.booking_id);
    return {
      ...p,
      receipt_signed_url: signedUrlByPath.get(p.receipt_path) ?? null,
      verified_by_name: p.verified_by ? (adminNameById.get(p.verified_by) ?? null) : null,
      booking: b
        ? {
            reference: b.reference,
            customer_name: b.customer_name,
            customer_email: b.customer_email,
            customer_phone: b.customer_phone,
            ticket_type_name: b.ticket_type_name,
            quantity: b.quantity,
            total_etb: b.total_etb,
            status: b.status,
          }
        : null,
    };
  });

  const tickets: AdminTicketRow[] = (ticketsRes.data ?? []).map((t) => {
    const b = bookingById.get(t.booking_id);
    return {
      ...t,
      booking_reference: b?.reference ?? "—",
      customer_name: b?.customer_name ?? "—",
      customer_email: b?.customer_email ?? "—",
      customer_phone: b?.customer_phone ?? "—",
    };
  });

  const checkIns: AdminCheckInRow[] = (checkInsRes.data ?? []).map((c) => ({
    ...c,
    scanned_by_name: c.scanned_by ? (adminNameById.get(c.scanned_by) ?? null) : null,
  }));

  // Compute real stats (zero hardcoded numbers)
  const confirmedBookings = bookings.filter((b) => b.status === "confirmed");
  const totalTicketsSold = confirmedBookings.reduce((sum, b) => sum + b.quantity, 0);
  const approvedPaymentRows = payments.filter((p) => p.status === "approved");
  const verifiedRevenueEtb = approvedPaymentRows.reduce((sum, p) => sum + p.amount_etb, 0);
  const pendingPayments = payments.filter((p) => p.status === "pending").length;
  const approvedPayments = approvedPaymentRows.length;
  const rejectedPayments = payments.filter((p) => p.status === "rejected").length;
  const checkedInAttendees = tickets.filter((t) => t.status === "checked_in").length;

  const categoryMap = new Map<string, { name: string; bookings: number; tickets: number; revenueEtb: number }>();
  for (const b of bookings) {
    const entry = categoryMap.get(b.ticket_type_name) ?? {
      name: b.ticket_type_name,
      bookings: 0,
      tickets: 0,
      revenueEtb: 0,
    };
    entry.bookings += 1;
    if (b.status === "confirmed") {
      entry.tickets += b.quantity;
      entry.revenueEtb += b.total_etb;
    }
    categoryMap.set(b.ticket_type_name, entry);
  }

  const methodMap = new Map<string, { method: string; count: number; totalEtb: number }>();
  for (const p of payments) {
    const label = p.method === "cbe" ? "CBE" : "Telebirr";
    const entry = methodMap.get(label) ?? { method: label, count: 0, totalEtb: 0 };
    entry.count += 1;
    if (p.status === "approved") {
      entry.totalEtb += p.amount_etb;
    }
    methodMap.set(label, entry);
  }

  // Group customers by normalized email
  const customerMap = new Map<string, AdminCustomerSummary>();
  for (const b of bookings) {
    const key = b.customer_email.trim().toLowerCase();
    const existing = customerMap.get(key) ?? {
      key,
      name: b.customer_name,
      email: b.customer_email,
      phone: b.customer_phone,
      bookingCount: 0,
      ticketCount: 0,
      totalConfirmedEtb: 0,
      lastBookingAt: b.created_at,
      bookings: [],
    };
    existing.bookingCount += 1;
    if (b.status === "confirmed") {
      existing.ticketCount += b.quantity;
      existing.totalConfirmedEtb += b.total_etb;
    }
    if (b.created_at > existing.lastBookingAt) {
      existing.lastBookingAt = b.created_at;
    }
    existing.bookings.push(b);
    customerMap.set(key, existing);
  }

  const customers = [...customerMap.values()].sort((a, b) =>
    b.lastBookingAt.localeCompare(a.lastBookingAt),
  );

  // Group referrers (normalized phone when present, otherwise normalized name)
  const referrerMap = new Map<string, AdminReferrerSummary>();
  for (const b of bookings) {
    const cleanName = (b.referrer_name ?? "").trim();
    const cleanPhone = (b.referrer_phone ?? "").trim();
    if (!cleanName && !cleanPhone) continue;

    const phoneKey = normalizeReferrerPhoneKey(cleanPhone);
    const key = phoneKey
      ? `phone:${phoneKey}`
      : `name:${cleanName.toLowerCase()}`;

    const existing = referrerMap.get(key) ?? {
      key,
      name: cleanName || "—",
      phone: cleanPhone || "—",
      approvedAttendees: 0,
      confirmedBookings: 0,
      totalBookings: 0,
      verifiedRevenueEtb: 0,
    };

    if (
      cleanName &&
      (existing.name === "—" || cleanName.length > existing.name.length)
    ) {
      existing.name = cleanName;
    }
    if (cleanPhone && existing.phone === "—") {
      existing.phone = cleanPhone;
    }

    existing.totalBookings += 1;
    if (b.status === "confirmed") {
      existing.confirmedBookings += 1;
      existing.approvedAttendees += b.quantity;
      existing.verifiedRevenueEtb += b.total_etb;
    }
    referrerMap.set(key, existing);
  }

  const referrers = [...referrerMap.values()].sort(
    (a, b) =>
      b.approvedAttendees - a.approvedAttendees ||
      b.totalBookings - a.totalBookings ||
      a.name.localeCompare(b.name),
  );

  return {
    stats: {
      totalBookings: bookings.length,
      confirmedBookings: confirmedBookings.length,
      totalTicketsSold,
      verifiedRevenueEtb,
      pendingPayments,
      approvedPayments,
      rejectedPayments,
      checkedInAttendees,
      categoryBreakdown: [...categoryMap.values()],
      paymentMethodBreakdown: [...methodMap.values()],
    },
    bookings,
    payments,
    tickets,
    customers,
    referrers,
    checkIns,
    settings: (settingsRes.data as AdminEventSettings | null) ?? null,
    ticketTypes: (ticketTypesRes.data ?? []) as AdminTicketType[],
  };
}
