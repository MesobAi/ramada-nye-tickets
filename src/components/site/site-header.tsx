import Link from "next/link";
import { Button } from "@/components/ui/button";

export function SiteHeader({
  showMenu = false,
}: {
  logoUrl?: string;
  showMenu?: boolean;
}) {
  return (
    <header className="sticky top-3 z-40 mx-auto w-full max-w-6xl px-4 sm:px-6">
      <div className="flex h-14 items-center justify-between gap-3 rounded-full bg-card/95 px-4 shadow-warm backdrop-blur-md sm:h-16 sm:px-6">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-3 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <img
            src="/ramada-logo.png"
            alt="Ramada by Wyndham"
            className="h-7 w-auto shrink-0 object-contain sm:h-8"
          />
          <span className="hidden truncate text-sm font-semibold tracking-tight text-foreground sm:inline">
            Talent Bridge Ethiopia
          </span>
        </Link>

        <nav aria-label="Primary" className="flex shrink-0 items-center gap-2 sm:gap-5">
          <a
            href="#tickets"
            className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-heading sm:inline"
          >
            Tickets
          </a>
          {showMenu && (
            <a
              href="#menu"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-heading"
            >
              Menu
            </a>
          )}
          <Button size="default" asChild>
            <a href="#booking">Reserve</a>
          </Button>
        </nav>
      </div>
    </header>
  );
}
