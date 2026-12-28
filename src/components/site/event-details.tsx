import { CalendarDays, Disc3, MapPin } from "lucide-react";
import { PLACEHOLDER_ASSETS, isPlaceholderAsset } from "@/lib/assets";
import { EVENT_DEFAULTS } from "@/lib/event";

const DETAIL_CARDS = [
  {
    label: "When",
    icon: CalendarDays,
    title: "31 December 2026",
    lines: ["6:00 PM – Midnight EAT", "12:00 LT – 6:00 midnight"],
  },
  {
    label: "Where",
    icon: MapPin,
    title: "Ramada Hotel",
    lines: ["Addis Ababa, Ethiopia", "Hosted by Talent Bridge Ethiopia"],
  },
  {
    label: "What",
    icon: Disc3,
    title: "Food · Drinks · DJ",
    lines: [
      "Flavours, pours and music all night",
      "Early registration includes food & drinks for one",
    ],
  },
] as const;

export function EventDetails({
  gallery,
}: {
  gallery?: ReadonlyArray<{ src: string; alt: string }>;
}) {
  const images = gallery ?? PLACEHOLDER_ASSETS.gallery;
  const anyPlaceholder = images.some((image) => isPlaceholderAsset(image.src));
  const captions = [
    "Ramada Hotel · Addis Ababa",
    "New Year's Eve · 2026",
    "Food · Drinks · DJ",
  ];

  return (
    <section
      id="details"
      aria-labelledby="details-heading"
      className="relative scroll-mt-24 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">The Evening</p>
          <h2
            id="details-heading"
            className="mt-5 font-display text-4xl leading-[1.05] font-medium text-foreground sm:text-5xl lg:text-6xl"
          >
            One night. Every reason to{" "}
            <span className="text-gold-gradient italic">celebrate.</span>
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">
            {EVENT_DEFAULTS.tagline} Good company, generous plates, chilled
            drinks and a DJ carrying the room into the new year at Ramada
            Hotel, Addis Ababa.
          </p>
        </div>

        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {DETAIL_CARDS.map(({ label, icon: Icon, title, lines }) => (
            <article
              key={label}
              className="glass-card group relative overflow-hidden rounded-3xl p-7 transition-transform duration-500 hover:-translate-y-1 sm:p-8"
            >
              <div
                aria-hidden="true"
                className="absolute -top-16 -right-16 size-40 rounded-full bg-gold/[0.07] blur-2xl transition-opacity duration-500 group-hover:opacity-100"
              />
              <div className="flex items-center justify-between">
                <span className="flex size-12 items-center justify-center rounded-full border border-gold/30 bg-gold/[0.07] text-gold">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="text-[0.62rem] font-semibold tracking-[0.3em] text-gold/70 uppercase">
                  {label}
                </span>
              </div>
              <h3 className="mt-7 font-display text-3xl leading-tight font-medium text-foreground">
                {title}
              </h3>
              <div className="hairline-gold my-5 h-px" />
              <ul className="space-y-1.5 text-sm leading-relaxed text-muted-foreground">
                {lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {images.slice(0, 3).map((image, index) => (
            <figure
              key={image.src}
              className="group relative overflow-hidden rounded-2xl border border-gold/15 bg-card"
            >
              <img
                src={image.src}
                alt={image.alt}
                width={1200}
                height={900}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent"
              />
              <figcaption className="absolute inset-x-0 bottom-0 flex items-center gap-2 px-5 pb-4 text-[0.65rem] font-semibold tracking-[0.22em] text-foreground/90 uppercase">
                <span className="size-1.5 rotate-45 bg-gold" aria-hidden="true" />
                {captions[index]}
              </figcaption>
            </figure>
          ))}
        </div>
        {anyPlaceholder && (
          <p className="mt-4 text-center text-xs text-muted-foreground/80">
            Placeholder imagery — official event and venue photos will appear
            here once supplied.
          </p>
        )}
      </div>
    </section>
  );
}
