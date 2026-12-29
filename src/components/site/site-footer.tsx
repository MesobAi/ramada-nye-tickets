import Link from "next/link";
import { Separator } from "@/components/ui/separator";
import { EVENT_DEFAULTS, formatEventTime } from "@/lib/event";

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-background py-14">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-heading">
              {EVENT_DEFAULTS.name}
            </h2>
            <p className="text-sm text-muted-foreground">
              31 December 2026 · {formatEventTime()} – Midnight (12:00–6:00
              local time)
            </p>
            <p className="text-sm text-muted-foreground">
              {EVENT_DEFAULTS.venue} · Food, drinks and DJ
            </p>
          </div>

          <div className="space-y-1.5 sm:text-right">
            <p className="text-sm font-medium text-foreground">
              {EVENT_DEFAULTS.organizer}
            </p>
            <p className="text-sm text-muted-foreground">
              Ramada Hotel, Addis Ababa
            </p>
          </div>
        </div>

        <Separator className="my-6" />

        <div className="flex flex-col items-start justify-between gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>© 2026 {EVENT_DEFAULTS.organizer}. All rights reserved.</p>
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
