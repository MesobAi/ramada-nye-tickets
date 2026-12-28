import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Disc3,
  MapPin,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLACEHOLDER_ASSETS, isPlaceholderAsset } from "@/lib/assets";
import {
  EVENT_DEFAULTS,
  formatEventDate,
  formatEventTime,
} from "@/lib/event";

const ACTIVITIES = [
  { label: "Food", icon: UtensilsCrossed },
  { label: "Drinks", icon: Wine },
  { label: "DJ", icon: Disc3 },
] as const;

export function Hero({
  posterUrl = PLACEHOLDER_ASSETS.poster,
}: {
  posterUrl?: string;
}) {
  const posterIsPlaceholder = isPlaceholderAsset(posterUrl);

  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="stage-backdrop bg-grain relative isolate overflow-hidden"
    >
      {/* Ambient ornaments */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute top-24 -left-40 h-[34rem] w-[34rem] rounded-full bg-gold/[0.07] blur-3xl" />
        <div className="absolute -right-32 bottom-0 h-[30rem] w-[30rem] rounded-full bg-gold/[0.08] blur-3xl" />
        <div className="absolute inset-y-0 left-1/2 hidden w-px bg-gradient-to-b from-transparent via-gold/20 to-transparent lg:block" />
        <span className="absolute top-28 right-10 hidden font-display text-[11rem] leading-none text-gold/[0.04] select-none xl:block">
          2027
        </span>
      </div>

      <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-5 pt-32 pb-20 sm:px-8 sm:pt-36 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12 lg:pt-44 lg:pb-28">
        {/* Copy */}
        <div className="text-center lg:text-left">
          <p className="eyebrow animate-fade-up justify-center lg:justify-start">
            Talent Bridge Ethiopia presents
          </p>

          <h1
            id="hero-heading"
            className="animate-fade-up delay-1 mt-6 font-display font-medium tracking-[-0.02em]"
          >
            <span className="block text-[clamp(2.9rem,7.4vw,5.6rem)] leading-[0.95] text-foreground">
              New Year&apos;s Eve
            </span>
            <span className="text-gold-gradient animate-shimmer mt-1 block pb-2 text-[clamp(3.4rem,10.8vw,8.4rem)] leading-[0.88] font-semibold italic">
              Celebration
            </span>
          </h1>

          <p className="animate-fade-up delay-2 mx-auto mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg lg:mx-0">
            {EVENT_DEFAULTS.description}
          </p>

          <div className="animate-fade-up delay-3 mt-6 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
            {ACTIVITIES.map(({ label, icon: Icon }) => (
              <span
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-gold/20 bg-gold/[0.06] px-4 py-1.5 text-[0.72rem] font-semibold tracking-[0.2em] text-champagne uppercase"
              >
                <Icon className="size-3.5 text-gold" aria-hidden="true" />
                {label}
              </span>
            ))}
          </div>

          <div className="animate-fade-up delay-4 mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start">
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

          <p className="animate-fade-up delay-4 mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground lg:justify-start">
            <ShieldCheck className="size-4 text-gold/80" aria-hidden="true" />
            Digital QR ticket issued after your payment is verified
          </p>

          {/* Key facts */}
          <dl className="animate-fade-up delay-5 mt-10 grid gap-5 border-t border-gold/15 pt-7 text-left sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border border-gold/25 bg-gold/[0.06] text-gold">
                <CalendarDays className="size-4" aria-hidden="true" />
              </span>
              <div>
                <dt className="text-[0.62rem] font-semibold tracking-[0.24em] text-muted-foreground uppercase">
                  Date
                </dt>
                <dd className="mt-1 text-sm leading-snug font-medium text-champagne">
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
                <dd className="mt-1 text-sm leading-snug font-medium text-champagne">
                  {formatEventTime()} – Midnight EAT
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
                <dd className="mt-1 text-sm leading-snug font-medium text-champagne">
                  Ramada Hotel, Addis Ababa
                </dd>
              </div>
            </div>
          </dl>
        </div>

        {/* Poster */}
        <div className="animate-fade-in delay-2 relative mx-auto w-full max-w-[320px] sm:max-w-[380px] lg:max-w-[430px]">
          <div
            aria-hidden="true"
            className="animate-glow absolute -inset-8 rounded-full bg-gold/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="animate-spin-slow absolute -inset-5 rounded-[2.5rem] border border-dashed border-gold/20 sm:-inset-7"
          />

          <figure className="relative">
            <div className="relative rounded-[2rem] border border-gold/35 bg-[#0c0c10]/90 p-2.5 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.95)] backdrop-blur-sm sm:p-3">
              <div className="rounded-[1.55rem] border border-gold/20 p-1.5">
                <div className="overflow-hidden rounded-[1.15rem] bg-black">
                  <img
                    src={posterUrl}
                    alt="Official poster for the New Year's Eve Celebration at Ramada Hotel, Addis Ababa — 31 December 2026"
                    width={900}
                    height={1200}
                    fetchPriority="high"
                    className="aspect-[3/4] w-full object-cover"
                  />
                </div>
              </div>

              {/* Corner accents */}
              <span
                aria-hidden="true"
                className="absolute -top-1.5 -left-1.5 size-7 rounded-tl-xl border-t-2 border-l-2 border-gold"
              />
              <span
                aria-hidden="true"
                className="absolute -top-1.5 -right-1.5 size-7 rounded-tr-xl border-t-2 border-r-2 border-gold"
              />
              <span
                aria-hidden="true"
                className="absolute -bottom-1.5 -left-1.5 size-7 rounded-bl-xl border-b-2 border-l-2 border-gold"
              />
              <span
                aria-hidden="true"
                className="absolute -right-1.5 -bottom-1.5 size-7 rounded-br-xl border-r-2 border-b-2 border-gold"
              />
            </div>

            <div className="glass-card animate-float absolute -bottom-6 -left-8 hidden items-center gap-3 rounded-2xl px-4 py-3 sm:flex">
              <span className="bg-gold-gradient flex size-10 items-center justify-center rounded-full text-primary-foreground">
                <Sparkles className="size-4" aria-hidden="true" />
              </span>
              <div className="leading-tight">
                <p className="text-[0.6rem] font-semibold tracking-[0.22em] text-gold uppercase">
                  Thursday
                </p>
                <p className="font-display text-xl font-semibold text-champagne">
                  31 · 12 · 2026
                </p>
              </div>
            </div>

            <figcaption className="mt-8 text-center text-xs text-muted-foreground sm:mt-7">
              {posterIsPlaceholder ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/15 bg-background/60 px-3 py-1">
                  Official poster artwork is on its way — placeholder shown
                </span>
              ) : (
                <span>
                  {formatEventDate()} · Ramada Hotel, Addis Ababa
                </span>
              )}
            </figcaption>
          </figure>
        </div>
      </div>

      <div aria-hidden="true" className="hairline-gold h-px w-full" />
    </section>
  );
}
