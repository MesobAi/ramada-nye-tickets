import { cn } from "@/lib/utils";

const STEPS = [
  {
    number: "1",
    title: "Choose 1 or 2 people",
    text: "Pick 1 or 2 people, then share your contact details and each attendee's name.",
  },
  {
    number: "2",
    title: "Pay and upload your receipt",
    text: "Pay through CBE or Telebirr using the instructions shown, then submit your transaction reference and payment receipt.",
  },
  {
    number: "3",
    title: "Get verified, get your entrance cards",
    text: "Our team checks every payment personally. Once approved, each attendee receives a unique entrance card with a QR code.",
  },
] as const;

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-heading"
      className="scroll-mt-24 bg-background py-14 sm:py-16"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl text-left">
          <h2
            id="how-heading"
            className="text-3xl font-semibold tracking-tight text-heading"
          >
            How it works
          </h2>
          <p className="mt-2 text-base leading-relaxed text-muted-foreground">
            Three simple steps. No entrance card is issued until our team has
            verified your payment.
          </p>
        </div>

        <ol className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-8">
          {STEPS.map(({ number, title, text }, index) => {
            const hasNext = index < STEPS.length - 1;
            return (
              <li
                key={number}
                className="relative flex items-start gap-4 md:flex-col md:gap-4"
              >
                {/* Vertical connector on mobile */}
                {hasNext && (
                  <span
                    aria-hidden="true"
                    className="absolute top-11 -bottom-8 left-5 w-0.5 -translate-x-1/2 bg-primary/25 md:hidden"
                  />
                )}

                {/* Numbered circle + horizontal connector on desktop */}
                <div className="flex shrink-0 items-center md:w-full md:gap-3">
                  <span className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-warm-sm">
                    {number}
                  </span>
                  {hasNext && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "hidden h-0.5 flex-1 bg-primary/25 md:block md:-mr-8",
                      )}
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1 pt-1 md:pt-0">
                  <h3 className="text-lg font-semibold text-heading">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {text}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
