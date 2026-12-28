import { MapPin } from "lucide-react";

export function EventDetails() {
  return (
    <section
      id="details"
      aria-labelledby="details-heading"
      className="relative scroll-mt-4 py-4 sm:py-8"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="mb-4 text-sm font-semibold tracking-[0.2em] text-gold uppercase">
            The Evening
          </p>
          <h2
            id="details-heading"
            className="mb-4 font-display font-medium text-foreground sm:text-4xl"
          >
            One night. Food, drinks and DJ at Ramada Hotel, Addis Ababa.
          </h2>
        </div>

        {/* Single info row replacing the three merged cards */}
        <div className="mx-auto max-w-3xl mt-6 text-center space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold/25 bg-gold/[0.06] px-4 py-2 text-[0.68rem] font-semibold tracking-[0.18em] text-gold uppercase">
            <MapPin className="size-4" aria-hidden="true" />
            <span>Ramada Hotel, Addis Ababa</span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-gold/25 bg-gold/[0.06] px-4 py-2 text-[0.68rem] font-semibold tracking-[0.18em] text-gold uppercase">
            <span />
            <span>31 December 2026</span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-gold/25 bg-gold/[0.06] px-4 py-2 text-[0.68rem] font-semibold tracking-[0.18em] text-gold uppercase">
            <span />
            <span>6:00 PM – 12:00 AM EAT</span>
          </div>
        </div>
      </div>
    </section>
  );
}