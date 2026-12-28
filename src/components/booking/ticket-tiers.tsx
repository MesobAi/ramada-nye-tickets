"use client";

import {
  ArrowRight,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHalfMinuteClock } from "@/hooks/use-clock";
import { cn } from "@/lib/utils";
import {
  formatDateTimeEt,
  formatEtb,
  getTicketAvailability,
} from "@/lib/event";
import type { PublicTicketType } from "@/lib/tickets";
import { useBookingTier } from "./booking-provider";

type AvailabilityInfo = {
  available: boolean;
  reason?: "inactive" | "not_started" | "ended";
};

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
      className="relative scroll-mt-4 py-4 sm:py-8"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gold"
      />
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="mb-2 text-sm font-semibold tracking-[0.15em] text-gold uppercase">
            Tickets
          </p>
          <h2
            id="tickets-heading"
            className="mb-4 font-display font-medium text-foreground sm:text-4xl"
          >
            Choose your ticket
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Prices are in Ethiopian Birr (ETB) and are confirmed securely when
            you book.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {activeTypes.map((type) => {
            const availability: AvailabilityInfo = now
              ? getTicketAvailability(type, now)
              : { available: true };
            const canBook = now !== null && availability.available;
            const selected = selectedSlug === type.slug;

            return (
              <article
                key={type.slug}
                className={cn(
                  "group relative flex flex-col overflow-hidden rounded-lg border p-5 sm:p-6 transition-colors duration-200",
                  selected
                    ? "border-gold bg-gold/5 text-foreground"
                    : "bg-card hover:border-gold/30",
                  !canBook && "opacity-50 cursor-not-allowed",
                )}
                aria-current={selected ? "true" : undefined}
                style={{
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {/* Selection indicator */}
                {selected && (
                  <span
                    className="absolute -top-1 -left-1 size-3 rounded-full bg-gold text-foreground border-2 border-foreground"
                  />
                )}

                <h3 className="mt-2 font-display text-[1.25rem] leading-tight font-medium text-foreground">
                  {type.name}
                </h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {type.description}
                </p>

                <div className="mt-3 flex items-end justify-between gap-2">
                  <span className="tabular font-display text-2xl leading-none font-semibold text-gold">
                    {formatEtb(type.priceEtb)}
                  </span>

                  <span
                    className={cn(
                      "text-[0.56rem] font-semibold tracking-[0.14em] uppercase text-gold/80",
                      !canBook && "text-muted-foreground cursor-not-allowed",
                    )}
                  >
                    {canBook ? "ETB" : "Sold out"}
                  </span>
                </div>

                <hr className="my-3 hairline-gold" />

                <div className="mt-auto">
                  <AvailabilityNote
                    availability={availability}
                    nowKnown={now !== null}
                    startsAt={type.salesStartAt}
                  />
                  <Button
                    type="button"
                    variant={selected ? "gold" : "outlineGold"}
                    size="lg"
                    disabled={!canBook}
                    onClick={() => selectTier(type.slug)}
                    className="w-full rounded-full text-sm font-semibold tracking-[0.14em] uppercase"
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

        <p className="mt-4 text-xs text-muted-foreground/80">
          Registration periods are set by the organizer and can change. Early
          registration includes food and drinks for one person.
        </p>
      </div>
    </section>
  );
}

function AvailabilityNote({
  availability,
  nowKnown,
  startsAt,
}: {
  availability: AvailabilityInfo;
  nowKnown: boolean;
  startsAt: string | null;
}) {
  if (!nowKnown) {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <span />
        Checking availability…
      </span>
    );
  }
  if (availability.available) {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-gold">
        <CheckCircle className="size-3.5" aria-hidden="true" />
        Available now
      </span>
    );
  }
  if (availability.reason === "not_started") {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300/85">
        <span />
        Opens {startsAt ? formatDateTimeEt(startsAt) : "soon"}
      </span>
    );
  }
  if (availability.reason === "ended") {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-red-400/85">
        <XCircle className="size-3.5" aria-hidden="true" />
        Registration closed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground">
      <span />
      Not available
    </span>
  );
}