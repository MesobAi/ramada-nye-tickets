import { QrCode, ShieldCheck, Ticket } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatEtb } from "@/lib/event";
import type { PublicTicketType } from "@/lib/tickets";

export function BookingSummary({
  ticket,
  quantity,
  available,
}: {
  ticket: PublicTicketType | undefined;
  quantity: number;
  available: boolean;
}) {
  const total = ticket ? ticket.priceEtb * quantity : 0;

  return (
    <aside aria-label="Reservation summary">
      <Card className="gap-5 rounded-xl bg-card py-6 ring-0">
        <CardHeader className="gap-1 px-6">
          <CardTitle className="text-xl font-semibold text-foreground">
            Order summary
          </CardTitle>
        </CardHeader>

        <CardContent className="px-6">
          {ticket ? (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">
                    Ticket category
                  </p>
                  <p className="mt-1 text-base font-semibold text-foreground">
                    {ticket.name}
                  </p>
                </div>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border text-primary">
                  <Ticket className="size-4" aria-hidden="true" />
                </span>
              </div>

              <dl className="mt-5 space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">Price per ticket</dt>
                  <dd className="whitespace-nowrap font-medium tabular-nums text-foreground">
                    {formatEtb(ticket.priceEtb)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">Quantity</dt>
                  <dd className="whitespace-nowrap font-medium tabular-nums text-foreground">
                    {quantity} {quantity === 1 ? "ticket" : "tickets"}
                  </dd>
                </div>
              </dl>

              <Separator className="my-5" />

              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    Total due
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Pay this exact amount
                  </p>
                </div>
                <p className="whitespace-nowrap text-xl font-semibold tabular-nums text-foreground">
                  {formatEtb(total)}
                </p>
              </div>

              {!available && (
                <p
                  className="mt-4 rounded-lg border border-border bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground"
                  role="status"
                >
                  This category is not open for registration right now. Pick an
                  available ticket to continue.
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Select an available ticket category to see your total.
            </p>
          )}

          <Separator className="my-5" />

          <div className="space-y-2.5 text-xs leading-relaxed text-muted-foreground">
            <p className="flex items-start gap-2">
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              Every payment is verified by our team before a ticket is issued.
            </p>
            <p className="flex items-start gap-2">
              <QrCode
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              Your digital ticket with a unique QR code appears once approved.
            </p>
          </div>
        </CardContent>
      </Card>
    </aside>
  );
}
