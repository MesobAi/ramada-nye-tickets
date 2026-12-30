import fs from "node:fs";
import path from "node:path";
import { BookingExperience } from "@/components/booking/booking-section";
import { TicketTiers } from "@/components/booking/ticket-tiers";
import { Hero } from "@/components/site/hero";
import { HowItWorks } from "@/components/site/how-it-works";
import { MenuSection } from "@/components/site/menu-section";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { getBookingPageData } from "@/lib/data";

export default async function HomePage() {
  const { ticketTypes, payments, salesEnabled, eventInfo } =
    await getBookingPageData();
  const hasPoster = fs.existsSync(
    path.join(process.cwd(), "public", "poster.jpg"),
  );
  const hasMenu = fs.existsSync(
    path.join(process.cwd(), "public", "menu.jpg"),
  );

  const bookable = ticketTypes
    .filter((type) => type.isActive)
    .sort((a, b) => a.priceEtb - b.priceEtb);
  const initialSlug =
    bookable.find((type) => type.slug === "early")?.slug ??
    bookable[0]?.slug ??
    "early";

  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to content
      </a>
      <SiteHeader showMenu={hasMenu} />
      <main id="main" className="flex-1 bg-background">
        <Hero
          hasPoster={hasPoster}
          eventName={eventInfo.name}
          venue={eventInfo.venue}
          startsAt={eventInfo.startsAt}
          endsAt={eventInfo.endsAt}
        />

        <BookingExperience
          initialSlug={initialSlug}
          ticketTypes={ticketTypes}
          payments={payments}
          salesEnabled={salesEnabled}
        >
          <TicketTiers ticketTypes={ticketTypes} />
          {hasMenu && <MenuSection />}
          <HowItWorks />
        </BookingExperience>
      </main>
      <SiteFooter
        eventName={eventInfo.name}
        venue={eventInfo.venue}
        startsAt={eventInfo.startsAt}
      />
    </>
  );
}