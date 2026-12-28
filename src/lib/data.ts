import "server-only";
import { connection } from "next/server";
import { PLACEHOLDER_ASSETS } from "./assets";
import { PAYMENT_DEFAULTS } from "./event";
import {
  DEFAULT_PAYMENT_CONFIG,
  type PaymentConfig,
  type PaymentMethodConfig,
} from "./payment-config";
import { isSupabaseConfigured } from "./supabase/config";
import { getAdminSupabase } from "./supabase/admin";
import { DEFAULT_PUBLIC_TICKET_TYPES, type PublicTicketType } from "./tickets";

type TicketTypeRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price_etb: number;
  note: string | null;
  sales_start_at: string | null;
  sales_end_at: string | null;
  is_active: boolean;
};

export function mapTicketTypeRow(row: TicketTypeRow): PublicTicketType {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description ?? "",
    priceEtb: row.price_etb,
    note: row.note,
    salesStartAt: row.sales_start_at,
    salesEndAt: row.sales_end_at,
    isActive: row.is_active,
  };
}

/**
 * Ticket categories for the public booking flow. Falls back to the seed
 * defaults only when Supabase is not configured or unreachable, so the site
 * stays renderable. The booking server action always re-reads prices from the
 * database and never trusts these values.
 */
export async function getPublicTicketTypes(): Promise<PublicTicketType[]> {
  if (!isSupabaseConfigured()) return DEFAULT_PUBLIC_TICKET_TYPES;

  try {
    const { data, error } = await getAdminSupabase()
      .from("ticket_types")
      .select(
        "id, slug, name, description, price_etb, note, sales_start_at, sales_end_at, is_active",
      )
      .order("sort_order", { ascending: true });
    if (error || !data || data.length === 0) {
      if (error) console.error("getPublicTicketTypes:", error.message);
      return DEFAULT_PUBLIC_TICKET_TYPES;
    }
    return (data as TicketTypeRow[]).map(mapTicketTypeRow);
  } catch (error) {
    console.error("getPublicTicketTypes failed:", error);
    return DEFAULT_PUBLIC_TICKET_TYPES;
  }
}

type EventSettingsRow = {
  sales_enabled: boolean;
  cbe_account_name: string | null;
  cbe_account_number: string | null;
  cbe_instructions: string | null;
  cbe_qr_url: string | null;
  telebirr_account_name: string | null;
  telebirr_number: string | null;
  telebirr_instructions: string | null;
  telebirr_qr_url: string | null;
};

function mapPaymentConfig(row: EventSettingsRow | null): PaymentConfig {
  if (!row) return DEFAULT_PAYMENT_CONFIG;

  const cbe: PaymentMethodConfig = {
    id: "cbe",
    label: PAYMENT_DEFAULTS.cbe.label,
    shortLabel: PAYMENT_DEFAULTS.cbe.shortLabel,
    accountName: row.cbe_account_name?.trim() ?? "",
    accountNumber:
      row.cbe_account_number?.trim() || PAYMENT_DEFAULTS.cbe.accountNumber,
    instructions:
      row.cbe_instructions?.trim() || PAYMENT_DEFAULTS.cbe.instructions,
    qrUrl: row.cbe_qr_url?.trim() || PLACEHOLDER_ASSETS.cbeQr,
  };

  const telebirr: PaymentMethodConfig = {
    id: "telebirr",
    label: PAYMENT_DEFAULTS.telebirr.label,
    shortLabel: PAYMENT_DEFAULTS.telebirr.shortLabel,
    accountName: row.telebirr_account_name?.trim() ?? "",
    accountNumber:
      row.telebirr_number?.trim() || PAYMENT_DEFAULTS.telebirr.accountNumber,
    instructions:
      row.telebirr_instructions?.trim() ||
      PAYMENT_DEFAULTS.telebirr.instructions,
    qrUrl: row.telebirr_qr_url?.trim() || PLACEHOLDER_ASSETS.telebirrQr,
  };

  return { cbe, telebirr };
}

export type BookingPageData = {
  ticketTypes: PublicTicketType[];
  payments: PaymentConfig;
  salesEnabled: boolean;
};

/**
 * Data needed to render the public pricing grid and booking wizard.
 * `connection()` opts the page into per-request rendering so admin changes
 * (prices, sales windows, paused sales, payment details) show up immediately.
 */
export async function getBookingPageData(): Promise<BookingPageData> {
  await connection();

  const fallback: BookingPageData = {
    ticketTypes: DEFAULT_PUBLIC_TICKET_TYPES,
    payments: DEFAULT_PAYMENT_CONFIG,
    salesEnabled: true,
  };
  if (!isSupabaseConfigured()) return fallback;

  try {
    const supabase = getAdminSupabase();
    const [typesResult, settingsResult] = await Promise.all([
      supabase
        .from("ticket_types")
        .select(
          "id, slug, name, description, price_etb, note, sales_start_at, sales_end_at, is_active",
        )
        .order("sort_order", { ascending: true }),
      supabase
        .from("event_settings")
        .select(
          "sales_enabled, cbe_account_name, cbe_account_number, cbe_instructions, cbe_qr_url, telebirr_account_name, telebirr_number, telebirr_instructions, telebirr_qr_url",
        )
        .eq("id", 1)
        .maybeSingle(),
    ]);

    if (typesResult.error) {
      console.error("getBookingPageData ticket types:", typesResult.error.message);
    }
    if (settingsResult.error) {
      console.error("getBookingPageData settings:", settingsResult.error.message);
    }

    const ticketTypes =
      typesResult.data && typesResult.data.length > 0
        ? (typesResult.data as TicketTypeRow[]).map(mapTicketTypeRow)
        : DEFAULT_PUBLIC_TICKET_TYPES;
    const settings = (settingsResult.data as EventSettingsRow | null) ?? null;

    return {
      ticketTypes,
      payments: mapPaymentConfig(settings),
      salesEnabled: settings ? settings.sales_enabled : true,
    };
  } catch (error) {
    console.error("getBookingPageData failed:", error);
    return fallback;
  }
}
