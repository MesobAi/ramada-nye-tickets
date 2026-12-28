"use client";

import {
  ArrowRight,
  Ban,
  CircleCheck,
  Hourglass,
  Loader2,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHalfMinuteClock } from "@/hooks/use-clock";
import { cn } from "@/lib/utils";
import {
  formatDateTimeEt,
  formatEtb,
  getTicketAvailability,
  type Availability,
} from "@/lib/event";
import type { PublicTicketType } from "@/lib/tickets";
import { useBookingTier } from "./booking-provider";

function AvailabilityNote({
  availability,
  nowKnown,
  startsAt,
}: {
  availability: Availability;
  nowKnown: boolean;
  startsAt: string | null;
}) {
  if (!nowKnown) {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
        Checking availability…
      </span>
    );
  }
  if (availability.available) {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300/90">
        <CircleCheck className="size-4" aria-hidden="true" />
        Available now
      </span>
    );
  }
  if (availability.reason === "not_started") {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-amber-200/85">
        <Hourglass className="size-3.5" aria-hidden="true" />
        Opens {startsAt ? formatDateTimeEt(startsAt) : "soon"}
      </span>
    );
  }
  if (availability.reason === "ended") {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-rose-300/85">
        <Ban className="size-3.5" aria-hidden="true" />
        Registration closed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground">
      <Lock className="size-3.5" aria-hidden="true" />
      Not available
    </span>
  );
}

export function TicketTiers({
  ticketTypes,
}: {
  ticketTypes: PublicTicketType[];
}) {
  const { selectedSlug, selectTier } = useBookingTier();
  const nowMs = useHalfMinuteClock();
  const now = nowMs === null ? null : new Date(nowMs);

  const activeTypes = ticketTypes
    .filter((type) => type.isActive)
    .sort((a, b) => a.priceEtb - b.priceEtb);

  return (
    <section
      id="tickets"
      aria-labelledby="tickets-heading"
      className="relative scroll-mt-24 py-24 sm:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/25 to-transparent"
      />
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Tickets</p>
          <h2
            id="tickets-heading"
            className="mt-5 font-display text-4xl leading-[1.05] font-medium text-champagne sm:text-5xl lg:text-6xl"
          >
            Choose your{" "}
            <span className="text-gold-gradient italic">experience.</span>
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">
            Every ticket includes entry to the New Year&apos;s Eve celebration
            at Ramada Hotel. Prices are in Ethiopian Birr (ETB) and are
            confirmed securely when you book.
          </p>
        </div>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {activeTypes.map((type) => {
            const availability: Availability = now
              ? getTicketAvailability(type, now)
              : { available: true };
            const canBook = now !== null && availability.available;
            const selected = selectedSlug === type.slug;
            const featured = type.slug === "vip" || type.slug === "early";

            return (
              <article
                key={type.slug}
                className={cn(
                  "group relative flex flex-col overflow-hidden rounded-[1.75rem] border p-6 transition-all duration-300 sm:p-7",
                  featured
                    ? "border-gold/40 bg-[linear-gradient(180deg,rgba(201,163,93,0.13),rgba(13,13,16,0.96)_46%)] shadow-[0_34px_80px_-38px_rgba(201,163,93,0.55)]"
                    : "border-gold/15 bg-card/80 hover:border-gold/35",
                  selected &&
                    "border-gold/70 ring-1 ring-gold/35 ring-offset-2 ring-offset-background",
                )}
                aria-current={selected ? "true" : undefined}
              >
                {featured && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[3px] bg-gold-gradient"
                  />
                )}

                <div className="flex min-h-7 items-start justify-between gap-3">
                  {type.note ? (
                    <span className="inline-flex rounded-full border border-gold/25 bg-gold/[0.08] px-3 py-1 text-[0.6rem] font-semibold tracking-[0.18em] text-gold uppercase">
                      {type.note}
                    </span>
                  ) : (
                    <span />
                  )}
                  {selected && (
                    <span
                      className="flex size-6 shrink-0 items-center justify-center rounded-full bg-gold-gradient text-primary-foreground"
                      title="Selected ticket category"
                    >
                      <CircleCheck className="size-3.5" aria-hidden="true" />
                      <span className="sr-only">Selected</span>
                    </span>
                  )}
                </div>

                <h3 className="mt-5 font-display text-[1.75rem] leading-tight font-medium text-champagne">
                  {type.name}
                </h3>
                <p className="mt-2 min-h-[3rem] text-sm leading-relaxed text-muted-foreground">
                  {type.description}
                </p>

                <div className="mt-5 flex items-end gap-2">
                  <span className="tabular font-display text-5xl leading-none font-semibold text-gold-gradient sm:text-[3.35rem]">
                    {new Intl.NumberFormat("en-US").format(type.priceEtb)}
                  </span>
                  <span className="pb-1.5 text-[0.68rem] font-semibold tracking-[0.24em] text-gold/80 uppercase">
                    ETB
                  </span>
                </div>
                <span className="sr-only">{formatEtb(type.priceEtb)} per ticket</span>

                <div className="hairline-gold my-6 h-px" />

                <div className="mt-auto space-y-4">
                  <AvailabilityNote
                    availability={availability}
                    nowKnown={now !== null}
                    startsAt={type.salesStartAt}
                  />
                  <Button
                    type="button"
                    variant={featured || selected ? "gold" : "outlineGold"}
                    size="lg"
                    disabled={!canBook}
                    onClick={() => selectTier(type.slug)}
                    className="w-full rounded-full text-[0.74rem] font-semibold tracking-[0.16em] uppercase"
                    aria-label={
                      canBook
                        ? `${selected ? "Continue booking with" : "Choose"} ${type.name}, ${formatEtb(type.priceEtb)}`
                        : `${type.name} is not currently available`
                    }
                  >
                    {selected ? "Continue Booking" : "Choose Ticket"}
                    <ArrowRight aria-hidden="true" />
                  </Button>
                </div>
              </article>
            );
          })}
        </div>

        <p className="mt-8 text-center text-xs leading-relaxed text-muted-foreground/80">
          Registration periods are set by the organizer and can change. Early
          registration includes food and drinks for one person.
        </p>
      </div>
    </section>
  );
}
