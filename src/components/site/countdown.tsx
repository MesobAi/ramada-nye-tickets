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
  variant = "compact",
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
      ? "31 December 2026 · 6:00 PM – 12:00 AM EAT"
      : phase === "before"
        ? "Doors open in · 31 December 2026 · 6:00 PM – 12:00 AM EAT"
        : phase === "live"
          ? "Food, drinks and DJ until midnight — enjoy the night!"
          : "Thank you for celebrating with us.";

  const compact = variant === "compact";
  const gridVisible = !compact;

  return (
    <div
      className="flex flex-col gap-2 mt-2"
      role="timer"
      aria-label={`${heading}. ${subheading}`}
    >
      <p className="eyebrow">
        {compact ? "Countdown" : "The final countdown"}
      </p>

      <h2 className="mt-0 font-display text-sm font-medium text-foreground">
        {heading}
      </h2>

      {gridVisible && (
        <div
          className="grid w-full grid-cols-4 gap-2.5 sm:gap-4 max-w-2xl"
          aria-hidden="true"
        >
          {UNITS.map(
            ({ key, label }) => (
              <div
                key={key}
                className="flex flex-col items-center justify-center rounded-sm px-2 py-1 text-xs"
              >
                <span className="tabular font-display leading-none font-medium text-gold">
                  {now === null ? "--" : String(remaining[key]).padStart(2, "0")}
                </span>
                <span className="mt-1 text-[0.56rem] text-muted-foreground uppercase">
                  {label}
                </span>
              </div>
            )
          )}
        </div>
      )}

      <p className="text-sm text-muted-foreground mt-1">
        {subheading}
      </p>
    </div>
  );
}