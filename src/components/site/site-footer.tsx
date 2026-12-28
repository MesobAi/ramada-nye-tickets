import Link from "next/link";
import { Landmark, ShieldCheck, Smartphone } from "lucide-react";
import { PLACEHOLDER_ASSETS } from "@/lib/assets";
import { EVENT_DEFAULTS, PAYMENT_DEFAULTS } from "@/lib/event";

export function SiteFooter() {
  return (
    <footer className="relative mt-auto border-t border-gold/15 bg-[#f7f7f5]">
      <div
        aria-hidden="true"
        className="hairline-gold absolute inset-x-0 top-0 h-px"
      />
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.4fr_0.8fr_1fr_1fr]">
        <div>
          <img
            src={PLACEHOLDER_ASSETS.logo}
            alt="Ramada Hotel, Addis Ababa"
            width={392}
            height={96}
            className="h-11 w-auto"
          />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted-foreground">
            {EVENT_DEFAULTS.name} — {EVENT_DEFAULTS.activities.join(", ")} at
            Ramada Hotel, Addis Ababa. Thursday, 31 December 2026, 6:00 PM
            until midnight EAT.
          </p>
        </div>

        <nav aria-label="Footer">
          <h2 className="text-[0.66rem] font-semibold tracking-[0.26em] text-gold uppercase">
            Explore
          </h2>
          <ul className="mt-5 space-y-3 text-sm text-muted-foreground">
            <li>
              <a href="#details" className="transition-colors hover:text-foreground">
                The Evening
              </a>
            </li>
            <li>
              <a href="#tickets" className="transition-colors hover:text-foreground">
                Tickets &amp; Prices
              </a>
            </li>
            <li>
              <a href="#how-it-works" className="transition-colors hover:text-foreground">
                How It Works
              </a>
            </li>
            <li>
              <a href="#booking" className="transition-colors hover:text-foreground">
                Reserve Tickets
              </a>
            </li>
          </ul>
        </nav>

        <div>
          <h2 className="text-[0.66rem] font-semibold tracking-[0.26em] text-gold uppercase">
            Payment Methods
          </h2>
          <ul className="mt-5 space-y-4 text-sm">
            <li className="flex items-start gap-3">
              <Landmark className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
              <div>
                <p className="font-medium text-foreground">
                  {PAYMENT_DEFAULTS.cbe.label}
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  Account{" "}
                  <span className="tabular text-foreground/85">
                    {PAYMENT_DEFAULTS.cbe.accountNumber}
                  </span>
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <Smartphone className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
              <div>
                <p className="font-medium text-foreground">
                  {PAYMENT_DEFAULTS.telebirr.label}
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  Number{" "}
                  <span className="tabular text-foreground/85">
                    {PAYMENT_DEFAULTS.telebirr.accountNumber}
                  </span>
                </p>
              </div>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-[0.66rem] font-semibold tracking-[0.26em] text-gold uppercase">
            Organiser
          </h2>
          <ul className="mt-5 space-y-3 text-sm text-muted-foreground">
            <li className="font-medium text-foreground">
              {EVENT_DEFAULTS.organizer}
            </li>
            <li>Ramada Hotel, Addis Ababa</li>
            <li>Ethiopia</li>
          </ul>
          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground/85">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold/80" aria-hidden="true" />
            Every payment is verified by our team before a ticket is issued.
          </p>
        </div>
      </div>

      <div className="border-t border-gold/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 py-6 text-xs text-muted-foreground/80 sm:flex-row sm:px-8">
          <p>
            © 2026 {EVENT_DEFAULTS.organizer}. All rights reserved.
          </p>
          <div className="flex items-center gap-5">
            <span>Prices in Ethiopian Birr (ETB)</span>
            <Link
              href="/admin/login"
              className="transition-colors hover:text-gold"
            >
              Admin
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
