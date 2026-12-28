import { CalendarDays, Clock3, MapPin, QrCode, ShieldCheck, Ticket } from "lucide-react";
import { formatEtb } from "@/lib/event";
import type { PublicTicketType } from "@/lib/tickets";

export function BookingSummary({
  ticket,
  quantity,
  available,
}: {
  ticket: PublicTicketType | undefined;
  quantity: number;
  available: boolean;
}) {
  const total = ticket ? ticket.priceEtb * quantity : 0;

  return (
    <aside
      aria-label="Reservation summary"
      className="glass-card bg-grain relative overflow-hidden rounded-[1.75rem] p-6 sm:p-7 lg:sticky lg:top-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 size-56 rounded-full bg-gold/[0.1] blur-3xl"
      />
      <div className="relative">
        <p className="eyebrow">Your Reservation</p>
        <h3 className="mt-4 font-display text-3xl font-medium text-champagne">
          Order summary
        </h3>

        {ticket ? (
          <>
            <div className="mt-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-[0.62rem] font-semibold tracking-[0.22em] text-muted-foreground uppercase">
                  Ticket category
                </p>
                <p className="mt-1 font-display text-2xl leading-tight font-medium text-foreground">
                  {ticket.name}
                </p>
                {ticket.note && (
                  <p className="mt-1 text-xs text-gold/85">{ticket.note}</p>
                )}
              </div>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-gold/25 bg-gold/[0.07] text-gold">
                <Ticket className="size-5" aria-hidden="true" />
              </span>
            </div>

            <dl className="mt-6 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">Price per ticket</dt>
                <dd className="tabular font-medium text-foreground/90">
                  {formatEtb(ticket.priceEtb)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">Quantity</dt>
                <dd className="tabular font-medium text-foreground/90">
                  {quantity} {quantity === 1 ? "ticket" : "tickets"}
                </dd>
              </div>
            </dl>

            <div className="hairline-gold my-5 h-px" />

            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[0.62rem] font-semibold tracking-[0.22em] text-gold uppercase">
                  Total due
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Pay exactly this amount
                </p>
              </div>
              <p className="tabular font-display text-4xl leading-none font-semibold text-gold-gradient">
                {formatEtb(total)}
              </p>
            </div>

            {!available && (
              <p
                className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-xs leading-relaxed text-amber-200/90"
                role="status"
              >
                This category isn&apos;t open for registration right now. Pick an
                available ticket to continue.
              </p>
            )}
          </>
        ) : (
          <p className="mt-5 text-sm text-muted-foreground">
            Select an available ticket category to see your total.
          </p>
        )}

        <div className="hairline-gold my-6 h-px" />

        <ul className="space-y-3 text-sm text-muted-foreground">
          <li className="flex items-start gap-3">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
            Thursday, 31 December 2026
          </li>
          <li className="flex items-start gap-3">
            <Clock3 className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
            6:00 PM – Midnight EAT
          </li>
          <li className="flex items-start gap-3">
            <MapPin className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
            Ramada Hotel, Addis Ababa
          </li>
        </ul>

        <div className="mt-6 grid gap-2.5 rounded-2xl border border-gold/12 bg-background/50 p-4 text-xs leading-relaxed text-muted-foreground">
          <p className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold/85" aria-hidden="true" />
            Every payment is verified by our team before a ticket is issued.
          </p>
          <p className="flex items-start gap-2.5">
            <QrCode className="mt-0.5 size-4 shrink-0 text-gold/85" aria-hidden="true" />
            Your digital ticket with a unique QR code appears once approved.
          </p>
        </div>
      </div>
    </aside>
  );
}
