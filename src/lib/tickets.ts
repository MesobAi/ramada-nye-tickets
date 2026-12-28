import { TICKET_TYPE_DEFAULTS } from "./event";

export const MAX_TICKETS_PER_BOOKING = 10;

/** Ticket category shape exposed to the public site. */
export type PublicTicketType = {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceEtb: number;
  note: string | null;
  salesStartAt: string | null;
  salesEndAt: string | null;
  isActive: boolean;
};

/** Fallback data used before Supabase is configured (mirrors the DB seed). */
export const DEFAULT_PUBLIC_TICKET_TYPES: PublicTicketType[] = TICKET_TYPE_DEFAULTS.map(
  (seed) => ({
    id: seed.slug,
    slug: seed.slug,
    name: seed.name,
    description: seed.description,
    priceEtb: seed.priceEtb,
    note: seed.note,
    salesStartAt: seed.salesStartAt,
    salesEndAt: seed.salesEndAt,
    isActive: true,
  }),
);
