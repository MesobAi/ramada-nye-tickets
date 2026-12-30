import Image from "next/image";
import { Calendar, Clock3, MapPin } from "lucide-react";
import { Countdown } from "@/components/site/countdown";
import { Button } from "@/components/ui/button";
import { PLACEHOLDER_ASSETS } from "@/lib/assets";
import {
  EVENT_DEFAULTS,
  EVENT_ENDS_AT,
  EVENT_STARTS_AT,
  formatEventDate,
  formatEventLongDate,
  formatEventTime,
} from "@/lib/event";

export function Hero({
  hasPoster = false,
  eventName = EVENT_DEFAULTS.name,
  venue = EVENT_DEFAULTS.venue,
  startsAt = EVENT_STARTS_AT,
  endsAt = EVENT_ENDS_AT,
}: {
  hasPoster?: boolean;
  eventName?: string;
  venue?: string;
  startsAt?: string;
  endsAt?: string;
}) {
  const posterSrc = hasPoster ? "/poster.jpg" : PLACEHOLDER_ASSETS.poster;

  return (
    <section
      aria-labelledby="hero-heading"
      className="mx-auto w-full max-w-6xl px-4 pt-5 pb-10 sm:px-6 sm:pt-7 sm:pb-14"
    >
      <div
        id="top"
        className="animate-fade-in relative overflow-hidden rounded-3xl bg-primary px-6 pt-10 pb-16 text-primary-foreground shadow-warm-lg sm:px-10 sm:pt-14 sm:pb-20 lg:px-14 lg:pt-16 lg:pb-24"
      >
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-12">
          <div className="space-y-6 text-left">
            <p className="inline-flex items-center rounded-full bg-primary-foreground/12 px-3.5 py-1 text-xs font-medium tracking-wide text-primary-foreground/95">
              {formatEventLongDate(startsAt)} · Addis Ababa
            </p>

            <h1
              id="hero-heading"
              className="text-4xl leading-[1.03] font-semibold tracking-tight text-primary-foreground sm:text-5xl lg:text-7xl lg:tracking-[-0.03em]"
            >
              {eventName}
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-primary-foreground/90 sm:text-lg">
              Food, drinks, and live DJ music to ring in 2027 at Ramada Hotel.
            </p>

            <ul className="space-y-2.5 text-sm text-primary-foreground/90">
              <li className="flex items-center gap-2.5">
                <Calendar
                  className="size-4 shrink-0 text-background"
                  aria-hidden="true"
                />
                <span>{formatEventDate(startsAt)}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock3
                  className="size-4 shrink-0 text-background"
                  aria-hidden="true"
                />
                <span>
                  {formatEventTime(startsAt)} – Midnight (12:00–6:00 local time)
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <MapPin
                  className="size-4 shrink-0 text-background"
                  aria-hidden="true"
                />
                <span>{venue}</span>
              </li>
            </ul>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                size="xl"
                asChild
                className="bg-background text-foreground shadow-warm hover:bg-background/95"
              >
                <a href="#booking">Reserve Your Ticket</a>
              </Button>
              <Button
                size="xl"
                variant="ghost"
                asChild
                className="text-primary-foreground hover:bg-primary-foreground/12 hover:text-primary-foreground"
              >
                <a href="#tickets">View Tickets</a>
              </Button>
            </div>
          </div>

          <div className="flex justify-center lg:justify-end">
            <div className="w-full max-w-[280px] sm:max-w-[330px] lg:max-w-[360px]">
              <Image
                src={posterSrc}
                alt="Official poster for the New Year's Eve Celebration at Ramada Hotel, Addis Ababa"
                width={1080}
                height={1350}
                sizes="(max-width: 640px) 280px, (max-width: 1024px) 330px, 360px"
                priority
                className="h-auto w-full rotate-3 rounded-2xl object-cover shadow-warm-lg transition-transform duration-300 hover:rotate-1 motion-reduce:transition-none motion-reduce:hover:rotate-3"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Slim countdown bar overlapping the hero's bottom edge */}
      <div className="relative z-10 mx-auto -mt-8 max-w-3xl px-2 sm:-mt-9 sm:px-6">
        <Countdown variant="bar" startsAt={startsAt} endsAt={endsAt} />
      </div>
    </section>
  );
}
