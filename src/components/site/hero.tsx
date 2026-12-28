import {
  ArrowRight,
  CalendarDays,
  Clock3,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EVENT_DEFAULTS, formatEventTime } from "@/lib/event";

const ACTIVITIES = [
  { label: "Food", icon: "UtensilsCrossed" },
  { label: "Drinks", icon: "Wine" },
  { label: "DJ", icon: "Disc3" },
] as const;

export function Hero({
  posterUrl,
}: {
  posterUrl?: string;
}) {
  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="relative isolate overflow-hidden"
    >
      {/* Copy */}
      <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-5 pt-16 pb-12 sm:px-8 sm:pt-24 sm:pb-16 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12 lg:pt-32 lg:pb-20">
        <div className="text-center lg:text-left">
          <p className="mb-4 text-sm font-semibold tracking-[0.2em] text-gold uppercase">
            Talent Bridge Ethiopia presents
          </p>

          <h1
            id="hero-heading"
            className="mb-6 font-display font-medium tracking-[-0.02em] text-foreground"
          >
            New Year&#39;s Eve Celebration
          </h1>

          <p className="mb-8 max-w-xl text-base leading-relaxed text-muted-foreground">
            {EVENT_DEFAULTS.description}
          </p>

          <div className="mb-8 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
            {ACTIVITIES.map(({ label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-gold/20 bg-gold/[0.06] px-4 py-1.5 text-[0.72rem] font-semibold tracking-[0.2em] text-foreground uppercase"
              >
                {label}
              </span>
            ))}
          </div>

          <div className="mb-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button asChild variant="gold" size="xl" className="w-full sm:w-auto">
              <a href="#booking">
                Reserve Your Ticket
                <ArrowRight aria-hidden="true" />
              </a>
            </Button>
            <Button
              asChild
              variant="outlineGold"
              size="xl"
              className="w-full sm:w-auto"
            >
              <a href="#tickets">View Ticket Prices</a>
            </Button>
          </div>

          <p className="mb-4 text-xs text-muted-foreground">
            Digital QR ticket issued after your payment is verified
          </p>
        </div>

        {/* Key facts — shown once, clearly */}
        <dl className="mt-8 grid gap-4 border-t border-gold/15 pt-7 text-left sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border border-gold/25 bg-gold/[0.06] text-gold">
              <CalendarDays className="size-4" aria-hidden="true" />
            </span>
            <div>
              <dt className="text-[0.62rem] font-semibold tracking-[0.24em] text-muted-foreground uppercase">
                Date
              </dt>
              <dd className="mt-1 text-sm leading-snug font-medium text-foreground">
                31 December 2026
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border border-gold/25 bg-gold/[0.06] text-gold">
              <Clock3 className="size-4" aria-hidden="true" />
            </span>
            <div>
              <dt className="text-[0.62rem] font-semibold tracking-[0.24em] text-muted-foreground uppercase">
                Time
              </dt>
              <dd className="mt-1 text-sm leading-snug font-medium text-foreground">
                {formatEventTime()} – 12:00 AM EAT
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border border-gold/25 bg-gold/[0.06] text-gold">
              <MapPin className="size-4" aria-hidden="true" />
            </span>
            <div>
              <dt className="text-[0.62rem] font-semibold tracking-[0.24em] text-muted-foreground uppercase">
                Venue
              </dt>
              <dd className="mt-1 text-sm leading-snug font-medium text-foreground">
                Ramada Hotel, Addis Ababa
              </dd>
            </div>
          </div>
        </dl>
      </div>

      {/* Poster — one image slot, no placeholder labels, no corner brackets, no glowing overlay */}
      <div className="mt-12 sm:mt-16 lg:mt-20 relative mx-auto w-full max-w-[320px] sm:max-w-[380px] lg:max-w-[430px]">
        <div
          aria-hidden="true"
          className="absolute -inset-5 rounded-[2.5rem] border border-gold/15 bg-background/60"
        />

        <figure className="relative rounded-[2rem] bg-background p-2">
          <div className="rounded-[1.55rem] overflow-hidden bg-background">
            <img
              src={posterUrl}
              alt="Official poster for the New Year&#39;s Eve Celebration at Ramada Hotel, Addis Ababa"
              width={900}
              height={1200}
              fetchPriority="high"
              className="aspect-[3/4] w-full object-cover"
            />
          </div>

          {/* No corner accent brackets — clean image slot only */}

          {/* No glass card at bottom with day/month/year — removed per redesign */}
        </figure>
      </div>
    </section>
  );
}