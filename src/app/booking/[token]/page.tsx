import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import QRCode from "qrcode";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  QrCode,
  XCircle,
} from "lucide-react";
import { EntranceCard, type EntranceCardData } from "@/components/booking/entrance-card";
import { PrintTicketsButton } from "@/components/booking/print-tickets-button";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { resolveRamadaLogoUrl } from "@/lib/data";
import {
  EVENT_DEFAULTS,
  PAYMENT_DEFAULTS,
  formatDateTimeEt,
  formatEtb,
  formatEventDate,
  formatEventLongDate,
  formatEventTimeRange,
  type PaymentMethodId,
} from "@/lib/event";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/server-config";
import { hashToken } from "@/lib/tokens";

export const instant = false;

export const metadata: Metadata = {
  title: "Your Booking",
  robots: { index: false, follow: false },
};

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

type BookingRow = {
  id: string;
  reference: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  ticket_type_name: string;
  unit_price_etb: number;
  quantity: number;
  total_etb: number;
  attendee_names: string[] | null;
  status: "pending_verification" | "confirmed" | "rejected" | "cancelled";
  created_at: string;
};

type PaymentRow = {
  method: PaymentMethodId;
  amount_etb: number;
  transaction_reference: string;
  status: "pending" | "approved" | "rejected";
  submitted_at: string;
  verified_at: string | null;
  admin_note: string | null;
};

type TicketRow = {
  id: string;
  ticket_code: string;
  qr_token: string;
  ticket_type_name: string;
  attendee_index: number;
  reservation_number: number | null;
  attendee_name: string | null;
  status: "valid" | "checked_in" | "void";
  issued_at: string;
  checked_in_at: string | null;
};

function getBookingStatusMeta(
  status: BookingRow["status"],
  startsAt: string = EVENT_DEFAULTS.startsAt,
) {
  switch (status) {
    case "confirmed":
      return {
        label: "Confirmed",
        badgeVariant: "default" as const,
        icon: CheckCircle2,
        title: "Your tickets are ready",
        description: `Your payment has been verified. Show the QR code for each attendee at the entrance on ${formatEventLongDate(startsAt)}.`,
      };
    case "rejected":
      return {
        label: "Payment rejected",
        badgeVariant: "destructive" as const,
        icon: XCircle,
        title: "Payment could not be verified",
        description:
          "Our team reviewed your submission and could not verify the payment. Review the note below or contact the organizer.",
      };
    case "cancelled":
      return {
        label: "Cancelled",
        badgeVariant: "secondary" as const,
        icon: XCircle,
        title: "Reservation cancelled",
        description:
          "This reservation has been cancelled. Contact the organizer if you believe this is a mistake.",
      };
    default:
      return {
        label: "Pending verification",
        badgeVariant: "secondary" as const,
        icon: Clock3,
        title: "Waiting for payment verification",
        description:
          "We received your reservation and payment receipt. Save this page link — your entrance cards will appear here once our team approves your payment.",
      };
  }
}

export default async function BookingStatusPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await params;

  if (!TOKEN_PATTERN.test(token)) {
    notFound();
  }

  if (!isSupabaseConfigured()) {
    return (
      <>
        <SiteHeader />
        <main id="main" className="flex-1 bg-background py-12">
          <div className="mx-auto w-full max-w-6xl px-4">
            <Card className="mx-auto max-w-lg rounded-xl bg-card py-6 ring-0">
              <CardHeader className="gap-2 px-6">
                <CardTitle className="text-2xl font-semibold text-heading">
                  Booking status unavailable
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 px-6">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  The reservation service is not configured right now. Please
                  try again shortly.
                </p>
                <Button asChild>
                  <Link href="/">Back to event page</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  const supabase = getAdminSupabase();
  const tokenHash = hashToken(token);

  const { data: bookingData, error: bookingError } = await supabase
    .from("bookings")
    .select(
      "id, reference, customer_name, customer_email, customer_phone, ticket_type_name, unit_price_etb, quantity, total_etb, attendee_names, status, created_at",
    )
    .eq("access_token_hash", tokenHash)
    .maybeSingle();

  if (bookingError) {
    console.error("BookingStatusPage booking lookup:", bookingError.message);
    notFound();
  }

  const booking = bookingData as BookingRow | null;
  if (!booking) {
    notFound();
  }

  const [paymentResult, ticketsResult, settingsResult] = await Promise.all([
    supabase
      .from("payments")
      .select(
        "method, amount_etb, transaction_reference, status, submitted_at, verified_at, admin_note",
      )
      .eq("booking_id", booking.id)
      .order("submitted_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("tickets")
      .select(
        "id, ticket_code, qr_token, ticket_type_name, attendee_index, reservation_number, attendee_name, status, issued_at, checked_in_at",
      )
      .eq("booking_id", booking.id)
      .order("attendee_index", { ascending: true }),
    supabase
      .from("event_settings")
      .select("event_name, venue, starts_at, ends_at, logo_url")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  if (paymentResult.error) {
    console.error(
      "BookingStatusPage payment lookup:",
      paymentResult.error.message,
    );
  }
  if (ticketsResult.error) {
    console.error(
      "BookingStatusPage tickets lookup:",
      ticketsResult.error.message,
    );
  }

  const payment = (paymentResult.data as PaymentRow | null) ?? null;
  const tickets = (ticketsResult.data as TicketRow[] | null) ?? [];
  const settings = settingsResult.data as {
    event_name?: string | null;
    venue?: string | null;
    starts_at?: string | null;
    ends_at?: string | null;
    logo_url?: string | null;
  } | null;

  const logoUrl = resolveRamadaLogoUrl(settings?.logo_url);
  const eventName = settings?.event_name?.trim() || EVENT_DEFAULTS.name;
  const venue = settings?.venue?.trim() || EVENT_DEFAULTS.venue;
  const startsAt = settings?.starts_at || EVENT_DEFAULTS.startsAt;
  const endsAt = settings?.ends_at || EVENT_DEFAULTS.endsAt;
  const dateLabel = formatEventDate(startsAt);
  const timeLabel = formatEventTimeRange(startsAt, endsAt);

  const entranceCards: EntranceCardData[] =
    booking.status === "confirmed" && tickets.length > 0
      ? await Promise.all(
          tickets.map(async (ticket) => {
            const qrDataUrl = await QRCode.toDataURL(ticket.qr_token, {
              width: 380,
              margin: 2,
              errorCorrectionLevel: "M",
              color: {
                dark: "#1F1208",
                light: "#FBF0D5",
              },
            });
            const fallbackName =
              Array.isArray(booking.attendee_names) &&
              booking.attendee_names[ticket.attendee_index - 1]
                ? booking.attendee_names[ticket.attendee_index - 1]
                : booking.customer_name;
            return {
              id: ticket.id,
              reservationNumber: ticket.reservation_number,
              attendeeName: ticket.attendee_name?.trim() || fallbackName,
              attendeeIndex: ticket.attendee_index,
              ticketCode: ticket.ticket_code,
              ticketTypeName: ticket.ticket_type_name,
              status: ticket.status,
              checkedInAt: ticket.checked_in_at,
              qrDataUrl,
              eventName,
              dateLabel,
              timeLabel,
              venue,
              logoUrl,
            };
          }),
        )
      : [];

  const statusMeta = getBookingStatusMeta(booking.status, startsAt);
  const StatusIcon = statusMeta.icon;
  const paymentLabel = payment
    ? PAYMENT_DEFAULTS[payment.method]?.label ?? payment.method
    : null;

  return (
    <>
      <SiteHeader logoUrl={logoUrl} />
      <main id="main" className="flex-1 bg-background py-12">
        <div className="mx-auto w-full max-w-6xl px-4">
          <div className="print:hidden">
            <Button variant="ghost" size="sm" asChild className="-ml-2">
              <Link href="/">
                <ArrowLeft aria-hidden="true" />
                Back to event page
              </Link>
            </Button>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-muted-foreground">
                Booking reference{" "}
                <span className="font-semibold tabular-nums text-foreground">
                  {booking.reference}
                </span>
              </p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight text-heading">
                {eventName}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {dateLabel} · {timeLabel} · {venue}
              </p>
            </div>
            <Badge variant={statusMeta.badgeVariant} className="w-fit">
              {statusMeta.label}
            </Badge>
          </div>

          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            <div className="space-y-6">
              {/* Status callout */}
              <Card className="rounded-xl bg-card py-5 ring-0">
                <CardContent className="flex items-start gap-3 px-6">
                  <StatusIcon
                    className="mt-0.5 size-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1.5">
                    <h2 className="text-base font-semibold text-foreground">
                      {statusMeta.title}
                    </h2>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {statusMeta.description}
                    </p>
                    {payment?.admin_note && (
                      <p className="mt-2 rounded-lg border border-border bg-muted px-3 py-2 text-sm text-foreground">
                        <span className="font-medium">Note from organizer:</span>{" "}
                        {payment.admin_note}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Entrance cards */}
              {entranceCards.length > 0 && (
                <section aria-labelledby="tickets-heading" className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <h2
                      id="tickets-heading"
                      className="text-xl font-semibold text-heading"
                    >
                      Entrance cards ({entranceCards.length})
                    </h2>
                    <PrintTicketsButton />
                  </div>

                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    {entranceCards.map((card) => (
                      <EntranceCard key={card.id} card={card} />
                    ))}
                  </div>
                </section>
              )}

              {/* Pending QR placeholder info */}
              {booking.status === "pending_verification" && (
                <Card className="rounded-xl bg-card py-5 ring-0">
                  <CardContent className="flex items-start gap-3 px-6">
                    <QrCode
                      className="mt-0.5 size-5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      No QR tickets are issued until payment verification is
                      complete. Refresh this page later to check your status.
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Order summary */}
            <aside aria-label="Reservation summary">
              <Card className="gap-5 rounded-xl bg-card py-6 ring-0">
                <CardHeader className="gap-1 px-6">
                  <CardTitle className="text-xl font-semibold text-heading">
                    Order summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 px-6">
                  <dl className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-muted-foreground">Name</dt>
                      <dd className="text-right font-medium text-foreground">
                        {booking.customer_name}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-muted-foreground">Phone</dt>
                      <dd className="text-right font-medium tabular-nums text-foreground">
                        {booking.customer_phone}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-muted-foreground">Email</dt>
                      <dd className="break-all text-right font-medium text-foreground">
                        {booking.customer_email}
                      </dd>
                    </div>
                  </dl>

                  <Separator />

                  <dl className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-muted-foreground">Ticket category</dt>
                      <dd className="text-right font-medium text-foreground">
                        {booking.ticket_type_name}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-muted-foreground">Price per ticket</dt>
                      <dd className="whitespace-nowrap font-medium tabular-nums text-foreground">
                        {formatEtb(booking.unit_price_etb)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-muted-foreground">Quantity</dt>
                      <dd className="whitespace-nowrap font-medium tabular-nums text-foreground">
                        {booking.quantity}{" "}
                        {booking.quantity === 1 ? "ticket" : "tickets"}
                      </dd>
                    </div>
                  </dl>

                  <Separator />

                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm font-semibold text-foreground">
                      Total
                    </p>
                    <p className="whitespace-nowrap text-xl font-semibold tabular-nums text-foreground">
                      {formatEtb(booking.total_etb)}
                    </p>
                  </div>

                  {payment && (
                    <>
                      <Separator />
                      <dl className="space-y-2.5 text-sm">
                        <div className="flex items-center justify-between gap-4">
                          <dt className="text-muted-foreground">Payment method</dt>
                          <dd className="text-right font-medium text-foreground">
                            {paymentLabel}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <dt className="text-muted-foreground">Reference</dt>
                          <dd className="break-all text-right font-medium text-foreground">
                            {payment.transaction_reference}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <dt className="text-muted-foreground">Submitted</dt>
                          <dd className="text-right text-foreground">
                            {formatDateTimeEt(payment.submitted_at)}
                          </dd>
                        </div>
                        {payment.verified_at && (
                          <div className="flex items-center justify-between gap-4">
                            <dt className="text-muted-foreground">Verified</dt>
                            <dd className="text-right text-foreground">
                              {formatDateTimeEt(payment.verified_at)}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </>
                  )}
                </CardContent>
              </Card>
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter eventName={eventName} venue={venue} startsAt={startsAt} />
    </>
  );
}
