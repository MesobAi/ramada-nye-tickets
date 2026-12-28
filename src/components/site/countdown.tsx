"use client";

import { useSecondClock } from "@/hooks/use-clock";
import { EVENT_ENDS_AT, EVENT_STARTS_AT } from "@/lib/event";

type Remaining = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

function getRemaining(targetMs: number, nowMs: number): Remaining {
  const diff = Math.max(0, targetMs - nowMs);
  const totalSeconds = Math.floor(diff / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

const UNITS: Array<{ key: keyof Remaining; label: string }> = [
  { key: "days", label: "Days" },
  { key: "hours", label: "Hours" },
  { key: "minutes", label: "Minutes" },
  { key: "seconds", label: "Seconds" },
];

export function Countdown({
  startsAt = EVENT_STARTS_AT,
  endsAt = EVENT_ENDS_AT,
  variant = "section",
}: {
  startsAt?: string;
  endsAt?: string;
  variant?: "section" | "compact";
}) {
  const now = useSecondClock();

  const startMs = new Date(startsAt).getTime();
  const endMs = new Date(endsAt).getTime();

  let phase: "before" | "live" | "ended" = "before";
  let remaining: Remaining = { days: 0, hours: 0, minutes: 0, seconds: 0 };
  if (now !== null) {
    if (now < startMs) {
      phase = "before";
      remaining = getRemaining(startMs, now);
    } else if (now < endMs) {
      phase = "live";
    } else {
      phase = "ended";
    }
  }

  const heading =
    now === null
      ? "Countdown to the celebration"
      : phase === "before"
        ? "Doors open in"
        : phase === "live"
          ? "The celebration is underway"
          : "That's a wrap — see you next year";

  const subheading =
    now === null
      ? "31 December 2026 · 6:00 PM EAT"
      : phase === "before"
        ? "Thursday, 31 December 2026 · 6:00 PM EAT · Ramada Hotel, Addis Ababa"
        : phase === "live"
          ? "Food, drinks and DJ until midnight — enjoy the night!"
          : "Thank you for celebrating with Talent Bridge Ethiopia.";

  const compact = variant === "compact";

  return (
    <div
      className={
        compact
          ? "flex flex-col gap-4"
          : "flex flex-col items-center gap-8 text-center"
      }
      role="timer"
      aria-label={`${heading}. ${subheading}`}
    >
      <div className={compact ? "" : "max-w-2xl"}>
        <p className="eyebrow">{compact ? "Countdown" : "The final countdown"}</p>
        <h2
          className={
            compact
              ? "mt-3 font-display text-3xl leading-tight font-medium text-foreground"
              : "mt-4 font-display text-4xl leading-tight font-medium text-foreground sm:text-5xl"
          }
        >
          {heading}
        </h2>
      </div>

      <div
        className={`grid w-full grid-cols-4 ${compact ? "max-w-md gap-2" : "max-w-3xl gap-2.5 sm:gap-4"}`}
        aria-hidden="true"
      >
        {UNITS.map(({ key, label }) => (
          <div
            key={key}
            className={`glass-card relative flex flex-col items-center justify-center rounded-2xl ${
              compact ? "px-2 py-4" : "px-2 py-6 sm:py-8"
            }`}
          >
            <span
              className={`tabular font-display leading-none font-medium text-gold-gradient ${
                compact ? "text-4xl sm:text-5xl" : "text-5xl sm:text-7xl"
              }`}
            >
              {now === null ? "--" : String(remaining[key]).padStart(2, "0")}
            </span>
            <span
              className={`mt-2 font-semibold tracking-[0.24em] text-muted-foreground uppercase ${
                compact ? "text-[0.6rem]" : "text-[0.62rem] sm:text-xs"
              }`}
            >
              {label}
            </span>
          </div>
        ))}
      </div>

      <p
        className={`text-sm text-muted-foreground ${compact ? "" : "-mt-2 max-w-xl"}`}
      >
        {subheading}
      </p>
    </div>
  );
}
