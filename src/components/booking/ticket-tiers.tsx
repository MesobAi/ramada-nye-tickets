"use client";

import { ArrowRight, Check, Sparkles, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useHalfMinuteClock } from "@/hooks/use-clock";
import {
  EVENT_TIMEZONE,
  formatEtb,
  getTicketAvailability,
} from "@/lib/event";
import type { PublicTicketType } from "@/lib/tickets";
import { cn } from "@/lib/utils";
import { useBookingTier } from "./booking-provider";

type AvailabilityInfo = {
  available: boolean;
  reason?: "inactive" | "not_started" | "ended";
};

function formatOpensDate(iso: string | null): string {
  if (!iso) return "Opens soon";
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: EVENT_TIMEZONE,
    day: "numeric",
    month: "short",
  }).format(new Date(iso));
  return `Opens ${formatted}`;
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
      className="scroll-mt-24 bg-background py-14 sm:py-16"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl text-left">
          <h2
            id="tickets-heading"
            className="text-3xl font-semibold tracking-tight text-heading"
          >
            Choose your ticket
          </h2>
          <p className="mt-2 text-base leading-relaxed text-muted-foreground">
            Prices are per person in Ethiopian Birr (ETB). Tap a ticket to
            select it and jump to the reservation form.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {activeTypes.map((type) => {
            const availability: AvailabilityInfo = now
              ? getTicketAvailability(type, now)
              : { available: true };
            const canBook = now !== null && availability.available;
            const selected = selectedSlug === type.slug;
            const isVip = type.slug === "vip";

            return (
              <div
                key={type.slug}
                aria-current={selected ? "true" : undefined}
                onClick={() => {
                  if (canBook) selectTier(type.slug);
                }}
                className={cn(
                  "hover-lift relative flex h-full flex-col overflow-hidden rounded-3xl shadow-warm transition-all",
                  isVip
                    ? "bg-primary text-primary-foreground shadow-warm-lg"
                    : "bg-card text-card-foreground",
                  canBook ? "cursor-pointer" : "opacity-75",
                  selected &&
                    "ring-2 ring-primary ring-offset-4 ring-offset-background",
                )}
              >
                {/* Ticket upper details */}
                <div className="flex flex-1 flex-col px-6 pt-6 pb-5">
                  <div className="mb-3 flex min-h-6 items-center justify-between gap-2">
                    <TicketCardBadge
                      slug={type.slug}
                      isVip={isVip}
                      availability={availability}
                      nowKnown={now !== null}
                      startsAt={type.salesStartAt}
                    />
                    {selected && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                          isVip
                            ? "bg-primary-foreground text-primary"
                            : "bg-primary text-primary-foreground",
                        )}
                      >
                        <Check className="size-3" aria-hidden="true" />
                        Selected
                      </span>
                    )}
                  </div>

                  <h3
                    className={cn(
                      "text-xl font-semibold tracking-tight",
                      isVip ? "text-primary-foreground" : "text-heading",
                    )}
                  >
                    {type.name}
                  </h3>
                  <p
                    className={cn(
                      "mt-2 text-sm leading-relaxed",
                      isVip
                        ? "text-primary-foreground/85"
                        : "text-muted-foreground",
                    )}
                  >
                    {type.description}
                  </p>
                </div>

                {/* Perforated tear line with side notches */}
                <div className="relative flex items-center" aria-hidden="true">
                  <span className="absolute -left-3.5 size-7 rounded-full bg-background" />
                  <div
                    className={cn(
                      "mx-5 w-full border-t-2 border-dashed",
                      isVip
                        ? "border-primary-foreground/30"
                        : "border-border/75",
                    )}
                  />
                  <span className="absolute -right-3.5 size-7 rounded-full bg-background" />
                </div>

                {/* Ticket price stub & pill action */}
                <div className="mt-auto px-6 pt-5 pb-6">
                  <div className="flex items-baseline justify-between gap-2">
                    <p
                      className={cn(
                        "text-2xl font-bold tabular-nums",
                        isVip ? "text-primary-foreground" : "text-foreground",
                      )}
                    >
                      {formatEtb(type.priceEtb)}
                    </p>
                    <span
                      className={cn(
                        "text-xs",
                        isVip
                          ? "text-primary-foreground/75"
                          : "text-muted-foreground",
                      )}
                    >
                      per person
                    </span>
                  </div>

                  <Button
                    type="button"
                    variant={
                      isVip ? "secondary" : selected ? "default" : "outline"
                    }
                    size="lg"
                    disabled={!canBook}
                    onClick={(e) => {
                      e.stopPropagation();
                      selectTier(type.slug);
                    }}
                    className={cn(
                      "mt-4 w-full",
                      isVip &&
                        "bg-background text-foreground shadow-warm-sm hover:bg-background/95",
                    )}
                    aria-label={
                      canBook
                        ? `${selected ? "Continue booking with" : "Choose"} ${type.name}, ${formatEtb(type.priceEtb)}`
                        : `${type.name} is not currently available`
                    }
                  >
                    {selected ? "Selected · Reserve" : "Select ticket"}
                    <ArrowRight aria-hidden="true" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function TicketCardBadge({
  slug,
  isVip,
  availability,
  nowKnown,
  startsAt,
}: {
  slug: string;
  isVip: boolean;
  availability: AvailabilityInfo;
  nowKnown: boolean;
  startsAt: string | null;
}) {
  if (!nowKnown) {
    return null;
  }
  if (availability.reason === "not_started") {
    return (
      <Badge
        variant="secondary"
        className={cn(
          isVip && "bg-primary-foreground/15 text-primary-foreground",
        )}
      >
        {formatOpensDate(startsAt)}
      </Badge>
    );
  }
  if (availability.reason === "ended") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 text-xs font-medium",
          isVip ? "text-primary-foreground/90" : "text-destructive",
        )}
      >
        <XCircle className="size-3.5 shrink-0" aria-hidden="true" />
        Registration closed
      </span>
    );
  }
  if (isVip) {
    return (
      <Badge className="bg-background text-foreground">
        <Sparkles className="size-3" aria-hidden="true" />
        VIP Access
      </Badge>
    );
  }
  if (availability.available && slug === "early") {
    return <Badge variant="secondary">Food &amp; drinks for one</Badge>;
  }
  return null;
}
