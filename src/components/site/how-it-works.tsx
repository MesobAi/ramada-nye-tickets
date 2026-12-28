import { QrCode, ReceiptText, Ticket } from "lucide-react";

const STEPS = [
  {
    number: "01",
    icon: Ticket,
    title: "Choose your ticket",
    text: "Pick a category and quantity, then share the name, phone number and email for the reservation.",
  },
  {
    number: "02",
    icon: ReceiptText,
    title: "Pay & upload your receipt",
    text: "Pay through CBE or Telebirr using the instructions shown, then submit your transaction reference and payment receipt.",
  },
  {
    number: "03",
    icon: QrCode,
    title: "Get verified, get your QR ticket",
    text: "Our team checks every payment personally. Once approved, your digital ticket with a unique QR code appears on your booking page.",
  },
] as const;

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-heading"
      className="relative scroll-mt-24 py-24 sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="glass-card bg-grain relative overflow-hidden rounded-[2.25rem] px-6 py-14 sm:px-12 sm:py-16 lg:px-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 size-80 rounded-full bg-gold/[0.09] blur-3xl"
          />
          <div className="relative mx-auto max-w-2xl text-center">
            <p className="eyebrow">How It Works</p>
            <h2
              id="how-heading"
              className="mt-5 font-display text-4xl leading-[1.05] font-medium text-champagne sm:text-5xl"
            >
              From reservation to{" "}
              <span className="text-gold-gradient italic">QR ticket.</span>
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              Three simple steps. No ticket is issued until a member of the
              team has verified your payment.
            </p>
          </div>

          <ol className="relative mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
            {STEPS.map(({ number, icon: Icon, title, text }, index) => (
              <li key={number} className="relative text-center md:text-left">
                <div className="flex items-center justify-center gap-4 md:justify-start">
                  <span className="relative flex size-14 shrink-0 items-center justify-center rounded-full border border-gold/35 bg-gold/[0.07] text-gold">
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <span className="text-gold-gradient font-display text-5xl leading-none font-semibold">
                    {number}
                  </span>
                  {index < STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="hairline-gold absolute top-7 left-16 hidden h-px flex-1 md:block md:w-[calc(100%-5rem)]"
                    />
                  )}
                </div>
                <h3 className="mt-6 font-display text-2xl font-medium text-champagne">
                  {title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  {text}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
