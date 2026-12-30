import Link from "next/link";
import { Separator } from "@/components/ui/separator";
import {
  EVENT_DEFAULTS,
  EVENT_STARTS_AT,
  formatEventLongDate,
  formatEventTime,
} from "@/lib/event";

export function SiteFooter({
  eventName = EVENT_DEFAULTS.name,
  venue = EVENT_DEFAULTS.venue,
  startsAt = EVENT_STARTS_AT,
  organizer = EVENT_DEFAULTS.organizer,
}: {
  eventName?: string;
  venue?: string;
  startsAt?: string;
  organizer?: string;
}) {
  return (
    <footer className="mt-auto bg-background py-14">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-heading">
              {eventName}
            </h2>
            <p className="text-sm text-muted-foreground">
              {formatEventLongDate(startsAt)} · {formatEventTime(startsAt)} –
              Midnight (12:00–6:00 local time)
            </p>
            <p className="text-sm text-muted-foreground">
              {venue} · Food, drinks and DJ
            </p>
          </div>

          <div className="space-y-1.5 sm:text-right">
            <p className="text-sm font-medium text-foreground">{organizer}</p>
            <p className="text-sm text-muted-foreground">{venue}</p>
          </div>
        </div>

        <Separator className="my-6" />

        <div className="flex flex-col items-start justify-between gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>© 2026 {organizer}. All rights reserved.</p>
          <Link
            href="/admin/login"
            className="transition-colors hover:text-foreground"
          >
            Admin
          </Link>
        </div>
      </div>
    </footer>
  );
}
