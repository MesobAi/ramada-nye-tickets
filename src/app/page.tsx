import { BookingExperience } from "@/components/booking/booking-section";
import { TicketTiers } from "@/components/booking/ticket-tiers";
import { Countdown } from "@/components/site/countdown";
import { EventDetails } from "@/components/site/event-details";
import { Hero } from "@/components/site/hero";
import { HowItWorks } from "@/components/site/how-it-works";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { getBookingPageData } from "@/lib/data";

// Prices, registration windows and payment details are read per request so
// admin changes are reflected immediately. Blocking SSR is intentional here.
export const instant = false;

export default async function HomePage() {
  const { ticketTypes, payments, salesEnabled } = await getBookingPageData();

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
        className="sr-only z-[100] rounded-full bg-gold px-5 py-2 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Hero />

        <section
          aria-label="Countdown to the event"
          className="relative border-b border-gold/10 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <Countdown />
          </div>
        </section>

        <EventDetails />

        <BookingExperience
          initialSlug={initialSlug}
          ticketTypes={ticketTypes}
          payments={payments}
          salesEnabled={salesEnabled}
        >
          <TicketTiers ticketTypes={ticketTypes} />
          <HowItWorks />
        </BookingExperience>
      </main>
      <SiteFooter />
    </>
  );
}
