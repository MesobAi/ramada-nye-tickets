"use client";

import { useSecondClock } from "@/hooks/use-clock";
import { EVENT_ENDS_AT, EVENT_STARTS_AT } from "@/lib/event";
import { cn } from "@/lib/utils";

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

const UNITS: Array<{ key: keyof Remaining; label: string; shortLabel: string }> = [
  { key: "days", label: "Days", shortLabel: "Days" },
  { key: "hours", label: "Hours", shortLabel: "Hrs" },
  { key: "minutes", label: "Minutes", shortLabel: "Min" },
  { key: "seconds", label: "Seconds", shortLabel: "Sec" },
];

export function Countdown({
  startsAt = EVENT_STARTS_AT,
  endsAt = EVENT_ENDS_AT,
  variant = "bar",
  align = "left",
  onPrimary = false,
}: {
  startsAt?: string;
  endsAt?: string;
  variant?: "bar" | "section" | "compact";
  align?: "left" | "center";
  onPrimary?: boolean;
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
      ? "Doors open in"
      : phase === "before"
        ? "Doors open in"
        : phase === "live"
          ? "The celebration is underway"
          : "That's a wrap — see you next year";

  if (variant === "bar") {
    return (
      <div
        role="timer"
        aria-label={heading}
        className="flex flex-col items-center justify-between gap-2.5 rounded-3xl bg-card px-5 py-3.5 shadow-warm-lg sm:flex-row sm:gap-6 sm:rounded-full sm:px-7 sm:py-3"
      >
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-heading uppercase sm:text-sm">
          <span
            className="size-2 shrink-0 rounded-full bg-primary"
            aria-hidden="true"
          />
          <span>{heading}</span>
        </div>

        {(now === null || phase === "before") && (
          <div
            className="grid w-full grid-cols-4 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-5"
            aria-live="off"
          >
            {UNITS.map(({ key, shortLabel }) => (
              <div
                key={key}
                className="flex flex-col items-center rounded-2xl bg-secondary/70 px-2 py-1.5 sm:flex-row sm:items-baseline sm:gap-1.5 sm:bg-transparent sm:p-0"
              >
                <span className="text-lg leading-none font-bold tabular-nums text-foreground sm:text-xl">
                  {now === null ? "--" : String(remaining[key]).padStart(2, "0")}
                </span>
                <span className="mt-0.5 text-[11px] font-medium text-muted-foreground sm:mt-0 sm:text-xs">
                  {shortLabel}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const showGrid = variant === "section" || phase === "before";
  const compact = variant === "compact";

  return (
    <div
      className={cn(
        "flex flex-col gap-2",
        align === "center" ? "items-center text-center" : "items-start text-left",
      )}
      role="timer"
      aria-label={heading}
    >
      <p
        className={cn(
          "font-medium",
          onPrimary ? "text-primary-foreground/90" : "text-muted-foreground",
          compact ? "text-xs" : "text-sm",
        )}
      >
        {heading}
      </p>

      {showGrid && (
        <div
          className={cn(
            "grid grid-cols-4",
            compact ? "w-full max-w-xs gap-2" : "w-full max-w-md gap-3",
          )}
          aria-live="off"
        >
          {UNITS.map(({ key, label }) => (
            <div
              key={key}
              className={cn(
                "flex flex-col rounded-2xl bg-card shadow-warm-sm",
                align === "center" ? "items-center" : "items-start",
                compact ? "px-2.5 py-2" : "px-4 py-3.5",
              )}
            >
              <span
                className={cn(
                  "leading-none font-semibold tabular-nums text-foreground",
                  compact ? "text-lg sm:text-xl" : "text-2xl sm:text-3xl",
                )}
              >
                {now === null ? "--" : String(remaining[key]).padStart(2, "0")}
              </span>
              <span
                className={cn(
                  "text-muted-foreground",
                  compact ? "mt-1 text-[11px]" : "mt-1.5 text-xs",
                )}
              >
                {label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
