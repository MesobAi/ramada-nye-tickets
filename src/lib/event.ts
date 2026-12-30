/**
 * Event defaults. The admin dashboard can override event details, ticket
 * prices/registration windows and payment instructions; these values are the
 * seed + fallback used before the database is configured.
 */

export const EVENT_TIMEZONE = "Africa/Addis_Ababa";

/** 12:00 LT (Ethiopian time) = 6:00 PM EAT on Sunday, 3 January 2027. */
export const EVENT_STARTS_AT = "2027-01-03T18:00:00+03:00";
/** Ends at midnight EAT as Monday, 4 January 2027 begins. */
export const EVENT_ENDS_AT = "2027-01-04T00:00:00+03:00";
/** Late registration opens at 00:00 EAT on Sunday, 3 January 2027. */
export const LATE_REGISTRATION_STARTS_AT = "2027-01-03T00:00:00+03:00";

export const EVENT_DEFAULTS = {
  name: "New Year's Eve Celebration",
  organizer: "Talent Bridge Ethiopia",
  venue: "Ramada Hotel, Addis Ababa",
  venueShort: "Ramada Hotel",
  city: "Addis Ababa, Ethiopia",
  startsAt: EVENT_STARTS_AT,
  endsAt: EVENT_ENDS_AT,
  activities: ["Food", "Drinks", "DJ"] as const,
  tagline: "One unforgettable night. The city's brightest farewell to the year.",
  description:
    "Join us at Ramada Hotel, Addis Ababa for a New Year's Eve celebration of food, drinks and music by our DJ — from 6:00 PM until the clock strikes midnight.",
} as const;

export type PaymentMethodId = "cbe" | "telebirr";

export const PAYMENT_DEFAULTS = {
  cbe: {
    id: "cbe" as const,
    label: "Commercial Bank of Ethiopia",
    shortLabel: "CBE",
    accountNumber: "1000539578708",
    accountName: "",
    instructions:
      "Transfer the exact total for your reservation to the CBE account below, then upload your payment receipt and enter the transaction reference from your receipt.",
  },
  telebirr: {
    id: "telebirr" as const,
    label: "Telebirr",
    shortLabel: "Telebirr",
    accountNumber: "0996423456",
    accountName: "",
    instructions:
      "Scan the Telebirr QR code or send the exact total for your reservation to the Telebirr number below, then upload your payment receipt and enter the transaction reference from your receipt.",
  },
} as const;

export type TicketTypeSeed = {
  slug: "early" | "normal" | "late" | "vip";
  name: string;
  description: string;
  priceEtb: number;
  /** Optional period during which this category can be booked. Null = no bound. */
  salesStartAt: string | null;
  salesEndAt: string | null;
  sortOrder: number;
  /** Short note shown on the pricing card. */
  note: string | null;
};

/**
 * Working prices supplied in the brief (do not change from poster values).
 * Registration windows are explicit and editable in Admin → Settings.
 */
export const TICKET_TYPE_DEFAULTS: TicketTypeSeed[] = [
  {
    slug: "early",
    name: "Early Registration",
    description: "Includes food and drinks for one person.",
    priceEtb: 4500,
    salesStartAt: null,
    // Open until an admin sets an end date or deactivates the category.
    salesEndAt: null,
    sortOrder: 1,
    note: "Food & drinks included",
  },
  {
    slug: "normal",
    name: "Normal",
    description: "Standard entry to the New Year's Eve celebration.",
    priceEtb: 4500,
    salesStartAt: null,
    salesEndAt: null,
    sortOrder: 2,
    note: null,
  },
  {
    slug: "late",
    name: "Late Registration",
    description: `Late registration applies on ${formatEventLongDate(LATE_REGISTRATION_STARTS_AT)}.`,
    priceEtb: 5000,
    // Applies on 3 January 2027 (00:00 EAT) through the end of the event.
    salesStartAt: LATE_REGISTRATION_STARTS_AT,
    salesEndAt: EVENT_ENDS_AT,
    sortOrder: 3,
    note: `Available ${formatEventMonthDay(LATE_REGISTRATION_STARTS_AT)}`,
  },
  {
    slug: "vip",
    name: "VIP",
    description: "VIP access to the New Year's Eve celebration.",
    priceEtb: 6000,
    salesStartAt: null,
    salesEndAt: null,
    sortOrder: 4,
    note: "VIP access",
  },
];

export type TicketTypeLike = {
  name: string;
  priceEtb: number;
  salesStartAt: string | null;
  salesEndAt: string | null;
  isActive?: boolean;
};

export type Availability =
  | { available: true }
  | { available: false; reason: "inactive" | "not_started" | "ended" };

/** Registration windows are evaluated in Africa/Addis_Ababa via absolute instants. */
export function getTicketAvailability(
  type: TicketTypeLike,
  now: Date = new Date(),
): Availability {
  if (type.isActive === false) return { available: false, reason: "inactive" };
  const t = now.getTime();
  if (type.salesStartAt && t < new Date(type.salesStartAt).getTime()) {
    return { available: false, reason: "not_started" };
  }
  if (type.salesEndAt && t >= new Date(type.salesEndAt).getTime()) {
    return { available: false, reason: "ended" };
  }
  return { available: true };
}

export function formatEtb(amount: number): string {
  return `${new Intl.NumberFormat("en-US").format(amount)} ETB`;
}

/** e.g. "Sunday, 3 January 2027" */
export function formatEventDate(date: Date | string = EVENT_STARTS_AT): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: EVENT_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(date));
}

/** e.g. "3 January 2027" */
export function formatEventLongDate(date: Date | string = EVENT_STARTS_AT): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: EVENT_TIMEZONE,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(date));
}

/** e.g. "3 January" */
export function formatEventMonthDay(date: Date | string = EVENT_STARTS_AT): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: EVENT_TIMEZONE,
    day: "numeric",
    month: "long",
  }).format(new Date(date));
}

export function formatEventTime(date: Date | string = EVENT_STARTS_AT): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: EVENT_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(date));
}

/** e.g. "6:00 PM – 12:00 AM EAT" */
export function formatEventTimeRange(
  startsAt: Date | string = EVENT_STARTS_AT,
  endsAt: Date | string = EVENT_ENDS_AT,
): string {
  return `${formatEventTime(startsAt)} – ${formatEventTime(endsAt)} EAT`;
}

/** e.g. "03 Jan 2027, 6:00 PM EAT" */
export function formatDateTimeEt(date: Date | string): string {
  const d = new Date(date);
  const day = new Intl.DateTimeFormat("en-GB", {
    timeZone: EVENT_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
  return `${day}, ${formatEventTime(d)} EAT`;
}

/** e.g. "03 Jan 2027" */
export function formatDateEt(date: Date | string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: EVENT_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(date));
}

export function toEatInputValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: EVENT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Converts a datetime-local value entered as Addis Ababa time into an ISO instant with +03:00. */
export function fromEatInputValue(value: string): string | null {
  if (!value) return null;
  // datetime-local gives "YYYY-MM-DDTHH:mm"; Addis Ababa is UTC+3 year-round.
  const withSeconds = value.length === 16 ? `${value}:00` : value;
  const date = new Date(`${withSeconds}+03:00`);
  if (Number.isNaN(date.getTime())) return null;
  return `${withSeconds}+03:00`;
}
