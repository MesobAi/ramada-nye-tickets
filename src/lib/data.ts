import "server-only";
import fs from "node:fs";
import path from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import { PLACEHOLDER_ASSETS } from "./assets";
import { EVENT_DEFAULTS, PAYMENT_DEFAULTS } from "./event";
import {
  DEFAULT_PAYMENT_CONFIG,
  type PaymentConfig,
  type PaymentMethodConfig,
} from "./payment-config";
import { isSupabaseConfigured } from "./supabase/server-config";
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
  "use cache";
  cacheLife("hours");
  cacheTag("public-event-data");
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
  event_name: string | null;
  venue: string | null;
  starts_at: string | null;
  ends_at: string | null;
  logo_url: string | null;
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

export function resolveRamadaLogoUrl(dbLogoUrl?: string | null): string {
  const rootPng = path.join(process.cwd(), "public", "ramada-logo.png");
  if (fs.existsSync(rootPng)) {
    return "/ramada-logo.png";
  }
  const localPng = path.join(process.cwd(), "public", "assets", "ramada-logo.png");
  if (fs.existsSync(localPng)) {
    return "/assets/ramada-logo.png";
  }
  if (dbLogoUrl && dbLogoUrl.trim()) {
    return dbLogoUrl.trim();
  }
  return PLACEHOLDER_ASSETS.logo;
}

function resolvePaymentQrUrl(
  filenames: string[],
  dbUrl: string | null | undefined,
): string | null {
  for (const filename of filenames) {
    const localPath = path.join(process.cwd(), "public", filename);
    if (fs.existsSync(localPath)) {
      return `/${filename}`;
    }
  }
  const trimmed = dbUrl?.trim();
  return trimmed ? trimmed : null;
}

function mapPaymentConfig(row: EventSettingsRow | null): PaymentConfig {
  const cbeQr = resolvePaymentQrUrl(["cbe-qr.png", "cbe-qr.jpg"], row?.cbe_qr_url);
  const telebirrQr = resolvePaymentQrUrl(["telebirr-qr.png", "telebirr-qr.jpg"], row?.telebirr_qr_url);

  if (!row) {
    return {
      cbe: { ...DEFAULT_PAYMENT_CONFIG.cbe, qrUrl: cbeQr },
      telebirr: { ...DEFAULT_PAYMENT_CONFIG.telebirr, qrUrl: telebirrQr },
    };
  }

  const cbe: PaymentMethodConfig = {
    id: "cbe",
    label: PAYMENT_DEFAULTS.cbe.label,
    shortLabel: PAYMENT_DEFAULTS.cbe.shortLabel,
    accountName: row.cbe_account_name?.trim() ?? "",
    accountNumber:
      row.cbe_account_number?.trim() || PAYMENT_DEFAULTS.cbe.accountNumber,
    instructions:
      row.cbe_instructions?.trim() || PAYMENT_DEFAULTS.cbe.instructions,
    qrUrl: cbeQr,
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
    qrUrl: telebirrQr,
  };

  return { cbe, telebirr };
}

export type BookingPageData = {
  ticketTypes: PublicTicketType[];
  payments: PaymentConfig;
  salesEnabled: boolean;
  logoUrl: string;
  eventInfo: {
    name: string;
    venue: string;
    startsAt: string;
    endsAt: string;
  };
};

/**
 * Data needed to render the public pricing grid and booking wizard.
 * Cached via `use cache` with tag `public-event-data` so public visits are
 * served statically/cached on Vercel, and immediately invalidated by admin
 * mutations via `updateTag("public-event-data")`.
 */
export async function getBookingPageData(): Promise<BookingPageData> {
  "use cache";
  cacheLife("hours");
  cacheTag("public-event-data");

  const fallback: BookingPageData = {
    ticketTypes: DEFAULT_PUBLIC_TICKET_TYPES,
    payments: DEFAULT_PAYMENT_CONFIG,
    salesEnabled: true,
    logoUrl: resolveRamadaLogoUrl(null),
    eventInfo: {
      name: EVENT_DEFAULTS.name,
      venue: EVENT_DEFAULTS.venue,
      startsAt: EVENT_DEFAULTS.startsAt,
      endsAt: EVENT_DEFAULTS.endsAt,
    },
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
          "event_name, venue, starts_at, ends_at, logo_url, sales_enabled, cbe_account_name, cbe_account_number, cbe_instructions, cbe_qr_url, telebirr_account_name, telebirr_number, telebirr_instructions, telebirr_qr_url",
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
      logoUrl: resolveRamadaLogoUrl(settings?.logo_url),
      eventInfo: {
        name: settings?.event_name?.trim() || EVENT_DEFAULTS.name,
        venue: settings?.venue?.trim() || EVENT_DEFAULTS.venue,
        startsAt: settings?.starts_at || EVENT_DEFAULTS.startsAt,
        endsAt: settings?.ends_at || EVENT_DEFAULTS.endsAt,
      },
    };
  } catch (error) {
    console.error("getBookingPageData failed:", error);
    return fallback;
  }
}
