"use client";

import { BookingTierProvider, useBookingTier } from "./booking-provider";

/**
 * Placeholder booking panel for the landing-page stage. The real multi-step
 * wizard replaces this in the booking-flow stage.
 */
function BookingPanelPlaceholder() {
  const { selectedSlug } = useBookingTier();
  return (
    <section id="booking" className="scroll-mt-24 py-24 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="glass-card mx-auto max-w-2xl rounded-[2rem] p-10 text-center">
          <p className="eyebrow justify-center">Reservations</p>
          <h2 className="mt-4 font-display text-4xl font-medium text-champagne">
            Booking opens here
          </h2>
          <p className="mt-3 text-sm text-muted-foreground">
            Selected ticket: <span className="text-gold">{selectedSlug}</span>
          </p>
        </div>
      </div>
    </section>
  );
}

export function BookingExperience({
  initialSlug = "early",
  children,
}: {
  initialSlug?: string;
  children: React.ReactNode;
}) {
  return (
    <BookingTierProvider initialSlug={initialSlug}>
      {children}
      <BookingPanelPlaceholder />
    </BookingTierProvider>
  );
}
