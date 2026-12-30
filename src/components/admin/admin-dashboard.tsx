"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Banknote,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Loader2,
  LogOut,
  QrCode,
  RefreshCw,
  Search,
  Ticket,
  XCircle,
} from "lucide-react";
import { logoutAdmin } from "@/app/actions/auth";
import {
  approvePaymentAction,
  checkInTicketAction,
  rejectPaymentAction,
  revokeTicketAction,
  updateEventSettingsAction,
  updateTicketTypeAction,
  type CheckInResponse,
} from "@/app/admin/actions";
import { QrScanner } from "@/components/admin/qr-scanner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type {
  AdminBookingRow,
  AdminCustomerSummary,
  AdminDashboardData,
  AdminPaymentRow,
  AdminTicketType,
} from "@/lib/admin-data";
import type { AdminSession } from "@/lib/auth";
import { formatDateTimeEt, formatEtb, toEatInputValue } from "@/lib/event";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 20;

const selectClassName =
  "h-10 w-full rounded-2xl border-0 bg-secondary/55 px-4 text-sm text-foreground shadow-[0_3px_12px_-3px_rgb(31_18_8/0.09),0_1px_4px_-1px_rgb(31_18_8/0.05)] outline-none transition-shadow focus-visible:ring-3 focus-visible:ring-ring/45";

function bookingBadgeVariant(status: AdminBookingRow["status"]) {
  if (status === "confirmed") return "default" as const;
  if (status === "rejected") return "destructive" as const;
  return "secondary" as const;
}

function paymentBadgeVariant(status: AdminPaymentRow["status"]) {
  if (status === "approved") return "default" as const;
  if (status === "rejected") return "destructive" as const;
  return "secondary" as const;
}

export function AdminDashboard({
  admin,
  initialData,
}: {
  admin: AdminSession;
  initialData: AdminDashboardData;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const actionLockRef = useRef(false);

  // Reservations filters & pagination
  const [resSearch, setResSearch] = useState("");
  const [resStatus, setResStatus] = useState("all");
  const [resCategory, setResCategory] = useState("all");
  const [resDate, setResDate] = useState("");
  const [resPage, setResPage] = useState(1);
  const [selectedBooking, setSelectedBooking] = useState<AdminBookingRow | null>(null);

  // Payments filter & notes
  const [payFilter, setPayFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [payNotes, setPayNotes] = useState<Record<string, string>>({});
  const [receiptPreview, setReceiptPreview] = useState<AdminPaymentRow | null>(null);

  // Tickets filters
  const [tktSearch, setTktSearch] = useState("");
  const [tktStatus, setTktStatus] = useState("all");
  const [tktCategory, setTktCategory] = useState("all");

  // Check-in
  const [manualCode, setManualCode] = useState("");
  const [checkInResult, setCheckInResult] = useState<CheckInResponse | null>(null);

  // Customers
  const [custSearch, setCustSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<AdminCustomerSummary | null>(null);

  // Settings form state
  const s = initialData.settings;
  const [eventName, setEventName] = useState(s?.event_name ?? "");
  const [organizer, setOrganizer] = useState(s?.organizer ?? "");
  const [venue, setVenue] = useState(s?.venue ?? "");
  const [startsAtLocal, setStartsAtLocal] = useState(toEatInputValue(s?.starts_at));
  const [endsAtLocal, setEndsAtLocal] = useState(toEatInputValue(s?.ends_at));
  const [salesEnabled, setSalesEnabled] = useState(s?.sales_enabled ?? true);
  const [cbeAccountName, setCbeAccountName] = useState(s?.cbe_account_name ?? "");
  const [cbeAccountNumber, setCbeAccountNumber] = useState(s?.cbe_account_number ?? "");
  const [cbeInstructions, setCbeInstructions] = useState(s?.cbe_instructions ?? "");
  const [telebirrAccountName, setTelebirrAccountName] = useState(s?.telebirr_account_name ?? "");
  const [telebirrNumber, setTelebirrNumber] = useState(s?.telebirr_number ?? "");
  const [telebirrInstructions, setTelebirrInstructions] = useState(s?.telebirr_instructions ?? "");

  const categoryOptions = useMemo(() => {
    const names = new Set<string>();
    for (const t of initialData.ticketTypes) names.add(t.name);
    for (const b of initialData.bookings) names.add(b.ticket_type_name);
    return [...names];
  }, [initialData.ticketTypes, initialData.bookings]);

  const filteredReservations = useMemo(() => {
    const q = resSearch.trim().toLowerCase();
    return initialData.bookings.filter((b) => {
      if (resStatus !== "all" && b.status !== resStatus) return false;
      if (resCategory !== "all" && b.ticket_type_name !== resCategory) return false;
      if (resDate && !b.created_at.startsWith(resDate)) return false;
      if (q) {
        const hay = `${b.reference} ${b.customer_name} ${b.customer_phone} ${b.customer_email} ${b.referrer_name ?? ""} ${b.referrer_phone ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialData.bookings, resSearch, resStatus, resCategory, resDate]);

  const totalResPages = Math.max(1, Math.ceil(filteredReservations.length / PAGE_SIZE));
  const pagedReservations = filteredReservations.slice(
    (resPage - 1) * PAGE_SIZE,
    resPage * PAGE_SIZE,
  );

  const filteredPayments = useMemo(() => {
    if (payFilter === "all") return initialData.payments;
    return initialData.payments.filter((p) => p.status === payFilter);
  }, [initialData.payments, payFilter]);

  const filteredTickets = useMemo(() => {
    const q = tktSearch.trim().toLowerCase();
    return initialData.tickets.filter((t) => {
      if (tktStatus !== "all" && t.status !== tktStatus) return false;
      if (tktCategory !== "all" && t.ticket_type_name !== tktCategory) return false;
      if (q) {
        const hay = `${t.ticket_code} ${t.booking_reference} ${t.customer_name} ${t.customer_phone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialData.tickets, tktSearch, tktStatus, tktCategory]);

  const filteredCustomers = useMemo(() => {
    const q = custSearch.trim().toLowerCase();
    if (!q) return initialData.customers;
    return initialData.customers.filter((c) =>
      `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(q),
    );
  }, [initialData.customers, custSearch]);

  function refresh() {
    router.refresh();
  }

  function handleApprove(paymentId: string) {
    if (actionLockRef.current || isPending) return;
    actionLockRef.current = true;
    startTransition(async () => {
      try {
        const res = await approvePaymentAction(paymentId, payNotes[paymentId]);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(
          `Approved ${res.data.bookingReference} — issued ${res.data.ticketsIssued} ticket(s).`,
        );
        setPayNotes((prev) => ({ ...prev, [paymentId]: "" }));
        refresh();
      } finally {
        actionLockRef.current = false;
      }
    });
  }

  function handleReject(paymentId: string) {
    if (actionLockRef.current || isPending) return;
    const reason = (payNotes[paymentId] ?? "").trim();
    if (reason.length < 3) {
      toast.error("Enter a rejection reason (at least 3 characters) in the note box first.");
      return;
    }
    actionLockRef.current = true;
    startTransition(async () => {
      try {
        const res = await rejectPaymentAction(paymentId, reason);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(`Rejected payment for ${res.data.bookingReference}.`);
        setPayNotes((prev) => ({ ...prev, [paymentId]: "" }));
        refresh();
      } finally {
        actionLockRef.current = false;
      }
    });
  }

  function handleRevoke(ticketId: string, ticketCode: string) {
    if (actionLockRef.current || isPending) return;
    if (!window.confirm(`Revoke ticket ${ticketCode}? This cannot be undone.`)) return;
    actionLockRef.current = true;
    startTransition(async () => {
      try {
        const res = await revokeTicketAction(ticketId);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(`Ticket ${ticketCode} revoked.`);
        refresh();
      } finally {
        actionLockRef.current = false;
      }
    });
  }

  function handleCheckIn(code: string) {
    if (actionLockRef.current || isPending) return;
    const trimmed = code.trim();
    if (!trimmed) return;
    actionLockRef.current = true;
    startTransition(async () => {
      try {
        const res = await checkInTicketAction(trimmed);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        setCheckInResult(res.data);
        setManualCode("");
        if (res.data.result === "admitted") {
          toast.success(`Admitted ${res.data.ticketCode}`);
        } else if (res.data.result === "already_used") {
          toast.error(`Already checked in: ${res.data.ticketCode}`);
        } else if (res.data.result === "void") {
          toast.error(`Ticket voided: ${res.data.ticketCode}`);
        } else {
          toast.error("Invalid ticket code.");
        }
        refresh();
      } finally {
        actionLockRef.current = false;
      }
    });
  }

  function handleSaveSettings() {
    if (actionLockRef.current || isPending) return;
    actionLockRef.current = true;
    startTransition(async () => {
      try {
        const res = await updateEventSettingsAction({
          eventName,
          organizer,
          venue,
          startsAtLocal,
          endsAtLocal,
          salesEnabled,
          cbeAccountName,
          cbeAccountNumber,
          cbeInstructions,
          telebirrAccountName,
          telebirrNumber,
          telebirrInstructions,
        });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success("Event settings saved.");
        refresh();
      } finally {
        actionLockRef.current = false;
      }
    });
  }

  const { stats } = initialData;
  const bookingPayments = selectedBooking
    ? initialData.payments.filter((p) => p.booking_id === selectedBooking.id)
    : [];
  const bookingTickets = selectedBooking
    ? initialData.tickets.filter((t) => t.booking_id === selectedBooking.id)
    : [];

  return (
    <div className="min-h-screen bg-background">
      {/* Floating sticky pill header matching main site */}
      <header className="sticky top-3 z-40 mx-auto w-full max-w-6xl px-4 pt-3 sm:px-6">
        <div className="flex h-14 items-center justify-between gap-3 rounded-full bg-card/95 px-4 shadow-warm backdrop-blur-md sm:h-16 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/ramada-logo.png"
              alt="Ramada by Wyndham"
              className="h-7 w-auto shrink-0 object-contain sm:h-8"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-heading sm:text-base">
                Admin Dashboard
              </p>
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                {admin.fullName} ({admin.role}) · {admin.email}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={refresh}
              disabled={isPending}
              aria-label="Refresh dashboard"
            >
              <RefreshCw
                className={isPending ? "animate-spin" : ""}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Button variant="secondary" size="sm" asChild>
              <Link href="/" aria-label="View public site">
                <ExternalLink aria-hidden="true" />
                <span className="hidden sm:inline">View site</span>
              </Link>
            </Button>
            <form action={logoutAdmin}>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                aria-label="Log out"
              >
                <LogOut aria-hidden="true" />
                <span className="hidden sm:inline">Log out</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Tabs
          defaultValue={stats.pendingPayments > 0 ? "payments" : "overview"}
          className="space-y-6"
        >
          <div className="overflow-x-auto pb-1">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="payments">
                Payments
                {stats.pendingPayments > 0 && (
                  <Badge
                    variant="secondary"
                    className="ml-1 h-4 px-1.5 text-[11px]"
                  >
                    {stats.pendingPayments}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="reservations">Reservations</TabsTrigger>
              <TabsTrigger value="tickets">Tickets</TabsTrigger>
              <TabsTrigger value="checkin">Check-in</TabsTrigger>
              <TabsTrigger value="customers">Customers</TabsTrigger>
              <TabsTrigger value="settings">Settings</TabsTrigger>
              <TabsTrigger value="logs">Logs</TabsTrigger>
            </TabsList>
          </div>

          {/* OVERVIEW */}
          <TabsContent value="overview" className="animate-fade-in space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard
                label="Total bookings"
                value={String(stats.totalBookings)}
                icon={CalendarCheck2}
              />
              <StatCard
                label="Tickets sold"
                value={String(stats.totalTicketsSold)}
                icon={Ticket}
              />
              <StatCard
                label="Verified revenue"
                value={formatEtb(stats.verifiedRevenueEtb)}
                icon={Banknote}
                highlight
              />
              <StatCard
                label="Checked-in attendees"
                value={String(stats.checkedInAttendees)}
                icon={QrCode}
              />
              <StatCard
                label="Pending payments"
                value={String(stats.pendingPayments)}
                icon={Clock3}
              />
              <StatCard
                label="Approved payments"
                value={String(stats.approvedPayments)}
                icon={CheckCircle2}
              />
              <StatCard
                label="Rejected payments"
                value={String(stats.rejectedPayments)}
                icon={XCircle}
              />
              <StatCard
                label="Confirmed bookings"
                value={String(stats.confirmedBookings)}
                icon={CheckCircle2}
              />
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <Card className="rounded-3xl bg-card py-6 shadow-warm ring-0">
                <CardHeader className="px-6">
                  <CardTitle className="text-base font-semibold">
                    Ticket categories
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-6">
                  {stats.categoryBreakdown.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No bookings yet.
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Category</TableHead>
                          <TableHead className="text-right">Bookings</TableHead>
                          <TableHead className="text-right">
                            Tickets sold
                          </TableHead>
                          <TableHead className="text-right">Revenue</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {stats.categoryBreakdown.map((c) => (
                          <TableRow key={c.name}>
                            <TableCell className="font-medium">
                              {c.name}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {c.bookings}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {c.tickets}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap tabular-nums">
                              {formatEtb(c.revenueEtb)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-3xl bg-card py-6 shadow-warm ring-0">
                <CardHeader className="px-6">
                  <CardTitle className="text-base font-semibold">
                    Payment methods
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-6">
                  {stats.paymentMethodBreakdown.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No payments yet.
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Method</TableHead>
                          <TableHead className="text-right">
                            Submissions
                          </TableHead>
                          <TableHead className="text-right">
                            Verified total
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {stats.paymentMethodBreakdown.map((m) => (
                          <TableRow key={m.method}>
                            <TableCell className="font-medium">
                              {m.method}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {m.count}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap tabular-nums">
                              {formatEtb(m.totalEtb)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </div>

            <ReferrersCard referrers={initialData.referrers} />

            <Card className="rounded-3xl bg-card py-6 shadow-warm ring-0">
              <CardHeader className="px-6">
                <CardTitle className="text-base font-semibold">
                  Recent reservations
                </CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto px-6">
                {initialData.bookings.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No reservations yet.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ref</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {initialData.bookings.slice(0, 8).map((b) => (
                        <TableRow key={b.id}>
                          <TableCell className="font-medium tabular-nums">
                            {b.reference}
                          </TableCell>
                          <TableCell>{b.customer_name}</TableCell>
                          <TableCell>
                            {b.ticket_type_name} × {b.quantity}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            {formatEtb(b.total_etb)}
                          </TableCell>
                          <TableCell>
                            <Badge variant={bookingBadgeVariant(b.status)}>
                              {b.status.replace("_", " ")}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* PAYMENTS */}
          <TabsContent value="payments" className="animate-fade-in space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(["pending", "approved", "rejected", "all"] as const).map(
                (status) => (
                  <Button
                    key={status}
                    size="sm"
                    variant={payFilter === status ? "default" : "outline"}
                    onClick={() => setPayFilter(status)}
                  >
                    {status[0].toUpperCase() + status.slice(1)}
                  </Button>
                ),
              )}
            </div>

            {filteredPayments.length === 0 ? (
              <Card className="rounded-3xl bg-card py-6 shadow-warm ring-0">
                <CardContent className="px-6 text-sm text-muted-foreground">
                  No {payFilter === "all" ? "" : `${payFilter} `}payments
                  found.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {filteredPayments.map((p) => (
                  <Card
                    key={p.id}
                    className="hover-lift rounded-3xl bg-card py-6 shadow-warm ring-0"
                  >
                    <CardContent className="space-y-4 px-6">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-semibold tabular-nums text-foreground">
                              {p.booking?.reference ?? "—"}
                            </span>
                            <Badge variant={paymentBadgeVariant(p.status)}>
                              {p.status}
                            </Badge>
                          </div>
                          <p className="mt-1 text-sm text-foreground">
                            {p.booking?.customer_name} ·{" "}
                            {p.booking?.customer_phone} ·{" "}
                            {p.booking?.customer_email}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {p.booking?.ticket_type_name} ×{" "}
                            {p.booking?.quantity} · Submitted{" "}
                            {formatDateTimeEt(p.submitted_at)}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-secondary/65 px-4 py-2.5 shadow-warm-sm sm:text-right">
                          <p className="text-lg font-bold whitespace-nowrap tabular-nums text-foreground">
                            {formatEtb(p.amount_etb)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {p.method === "cbe" ? "CBE" : "Telebirr"} · Ref:{" "}
                            <span className="font-semibold text-foreground">
                              {p.transaction_reference}
                            </span>
                          </p>
                        </div>
                      </div>

                      {p.booking && p.amount_etb !== p.booking.total_etb && (
                        <p className="rounded-2xl bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive shadow-warm-sm">
                          Amount mismatch: submitted {formatEtb(p.amount_etb)} vs
                          expected {formatEtb(p.booking.total_etb)}.
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {p.receipt_signed_url ? (
                          <>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setReceiptPreview(p)}
                            >
                              View receipt
                            </Button>
                            <Button variant="ghost" size="sm" asChild>
                              <a
                                href={p.receipt_signed_url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <ExternalLink aria-hidden="true" />
                                Open in tab
                              </a>
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Receipt URL unavailable
                          </span>
                        )}
                      </div>

                      {p.status === "pending" ? (
                        <div className="space-y-3 rounded-2xl bg-secondary/45 p-4">
                          <div>
                            <Label htmlFor={`note-${p.id}`}>
                              Verification note (required if rejecting)
                            </Label>
                            <Input
                              id={`note-${p.id}`}
                              value={payNotes[p.id] ?? ""}
                              onChange={(e) =>
                                setPayNotes((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional note for approval, or reason for rejection"
                              className="mt-1.5 bg-card"
                            />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              disabled={isPending}
                              onClick={() => handleApprove(p.id)}
                            >
                              {isPending ? (
                                <Loader2
                                  className="animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <CheckCircle2 aria-hidden="true" />
                              )}
                              Approve &amp; issue tickets
                            </Button>
                            <Button
                              variant="destructive"
                              disabled={isPending}
                              onClick={() => handleReject(p.id)}
                            >
                              <XCircle aria-hidden="true" />
                              Reject
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Verified by {p.verified_by_name ?? "Admin"} on{" "}
                          {p.verified_at ? formatDateTimeEt(p.verified_at) : "—"}
                          {p.admin_note ? ` · Note: ${p.admin_note}` : ""}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* RESERVATIONS */}
          <TabsContent value="reservations" className="animate-fade-in space-y-4">
            <Card className="rounded-3xl bg-card py-4 shadow-warm ring-0">
              <CardContent className="grid gap-3 px-5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-3 left-3.5 size-4 text-muted-foreground" />
                  <Input
                    value={resSearch}
                    onChange={(e) => {
                      setResSearch(e.target.value);
                      setResPage(1);
                    }}
                    placeholder="Name, phone, email, ref or referrer"
                    className="bg-secondary/55 pl-10"
                  />
                </div>
                <select
                  value={resStatus}
                  onChange={(e) => {
                    setResStatus(e.target.value);
                    setResPage(1);
                  }}
                  aria-label="Filter by status"
                  className={selectClassName}
                >
                  <option value="all">All statuses</option>
                  <option value="pending_verification">
                    Pending verification
                  </option>
                  <option value="confirmed">Confirmed</option>
                  <option value="rejected">Rejected</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <select
                  value={resCategory}
                  onChange={(e) => {
                    setResCategory(e.target.value);
                    setResPage(1);
                  }}
                  aria-label="Filter by category"
                  className={selectClassName}
                >
                  <option value="all">All categories</option>
                  {categoryOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <Input
                  type="date"
                  value={resDate}
                  onChange={(e) => {
                    setResDate(e.target.value);
                    setResPage(1);
                  }}
                  aria-label="Filter by date"
                  className="bg-secondary/55"
                />
              </CardContent>
            </Card>

            <Card className="rounded-3xl bg-card py-5 shadow-warm ring-0">
              <CardContent className="overflow-x-auto px-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ref</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Referred by</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pagedReservations.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={9}
                          className="text-center text-muted-foreground"
                        >
                          No reservations match your filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      pagedReservations.map((b) => (
                        <TableRow
                          key={b.id}
                          className="cursor-pointer hover:bg-secondary/45"
                          onClick={() => setSelectedBooking(b)}
                        >
                          <TableCell className="font-medium tabular-nums">
                            {b.reference}
                          </TableCell>
                          <TableCell>{b.customer_name}</TableCell>
                          <TableCell className="tabular-nums">
                            {b.customer_phone}
                          </TableCell>
                          <TableCell>{b.ticket_type_name}</TableCell>
                          <TableCell>
                            {b.referrer_name || b.referrer_phone ? (
                              <div className="min-w-0">
                                {b.referrer_name && (
                                  <p className="truncate font-medium text-foreground">
                                    {b.referrer_name}
                                  </p>
                                )}
                                {b.referrer_phone && (
                                  <p className="text-xs tabular-nums text-muted-foreground">
                                    {b.referrer_phone}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {b.quantity}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            {formatEtb(b.total_etb)}
                          </TableCell>
                          <TableCell>
                            <Badge variant={bookingBadgeVariant(b.status)}>
                              {b.status.replace("_", " ")}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                            {formatDateTimeEt(b.created_at)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>

                {totalResPages > 1 && (
                  <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      Page {resPage} of {totalResPages} (
                      {filteredReservations.length} total)
                    </span>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={resPage <= 1}
                        onClick={() => setResPage((p) => p - 1)}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={resPage >= totalResPages}
                        onClick={() => setResPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <ReferrersCard referrers={initialData.referrers} />
          </TabsContent>

          {/* TICKETS */}
          <TabsContent value="tickets" className="animate-fade-in space-y-4">
            <Card className="rounded-3xl bg-card py-4 shadow-warm ring-0">
              <CardContent className="grid gap-3 px-5 sm:grid-cols-3">
                <Input
                  value={tktSearch}
                  onChange={(e) => setTktSearch(e.target.value)}
                  placeholder="Ticket code, booking ref, customer"
                  className="bg-secondary/55"
                />
                <select
                  value={tktStatus}
                  onChange={(e) => setTktStatus(e.target.value)}
                  aria-label="Filter tickets by status"
                  className={selectClassName}
                >
                  <option value="all">All statuses</option>
                  <option value="valid">Valid</option>
                  <option value="checked_in">Checked in</option>
                  <option value="void">Void</option>
                </select>
                <select
                  value={tktCategory}
                  onChange={(e) => setTktCategory(e.target.value)}
                  aria-label="Filter tickets by category"
                  className={selectClassName}
                >
                  <option value="all">All categories</option>
                  {categoryOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </CardContent>
            </Card>

            <Card className="rounded-3xl bg-card py-5 shadow-warm ring-0">
              <CardContent className="overflow-x-auto px-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ticket code</TableHead>
                      <TableHead>Booking</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTickets.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          className="text-center text-muted-foreground"
                        >
                          No tickets issued yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredTickets.map((t) => (
                        <TableRow key={t.id}>
                          <TableCell className="font-medium tabular-nums">
                            {t.reservation_number !== null
                              ? `#${t.reservation_number} · `
                              : ""}
                            {t.ticket_code}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {t.booking_reference} (#{t.attendee_index})
                          </TableCell>
                          <TableCell>
                            {t.attendee_name || t.customer_name}
                          </TableCell>
                          <TableCell>{t.ticket_type_name}</TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                t.status === "valid"
                                  ? "default"
                                  : t.status === "void"
                                    ? "destructive"
                                    : "secondary"
                              }
                            >
                              {t.status.replace("_", " ")}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {t.status === "valid" && (
                              <Button
                                variant="destructive"
                                size="xs"
                                disabled={isPending}
                                onClick={() => handleRevoke(t.id, t.ticket_code)}
                              >
                                Revoke
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* CHECK-IN */}
          <TabsContent value="checkin" className="animate-fade-in space-y-4">
            <Card className="rounded-3xl bg-card py-6 shadow-warm ring-0">
              <CardHeader className="px-6">
                <CardTitle className="text-lg font-semibold">
                  QR check-in
                </CardTitle>
                <CardDescription>
                  Scan a customer&apos;s QR code with the camera or enter their
                  ticket code manually.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5 px-6">
                <QrScanner onScan={(value) => handleCheckIn(value)} />

                <Separator />

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleCheckIn(manualCode);
                  }}
                  className="flex flex-col gap-3 sm:flex-row"
                >
                  <Input
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="Enter ticket code (e.g. TKT-...) or paste QR token"
                    className="bg-secondary/55"
                  />
                  <Button type="submit" size="lg" disabled={isPending}>
                    Check in
                  </Button>
                </form>

                {checkInResult && (
                  <div
                    role="status"
                    className={cn(
                      "rounded-2xl p-4 text-sm shadow-warm-sm",
                      checkInResult.result === "admitted"
                        ? "bg-secondary text-foreground ring-2 ring-primary/30"
                        : "bg-destructive/10 text-destructive ring-2 ring-destructive/30",
                    )}
                  >
                    <p className="font-semibold">
                      {checkInResult.result === "admitted" &&
                        "ADMITTED — Valid ticket"}
                      {checkInResult.result === "already_used" &&
                        "REJECTED — Already checked in"}
                      {checkInResult.result === "void" &&
                        "REJECTED — Ticket voided"}
                      {checkInResult.result === "invalid" &&
                        "REJECTED — Invalid ticket"}
                    </p>
                    {checkInResult.ticketCode && (
                      <p className="mt-1 tabular-nums">
                        {checkInResult.reservationNumber !== null &&
                        checkInResult.reservationNumber !== undefined
                          ? `Card #${checkInResult.reservationNumber} · `
                          : ""}
                        Ticket: {checkInResult.ticketCode}
                        {checkInResult.attendeeName
                          ? ` · ${checkInResult.attendeeName}`
                          : checkInResult.customerName
                            ? ` · ${checkInResult.customerName}`
                            : ""}
                        {checkInResult.bookingReference
                          ? ` · Ref ${checkInResult.bookingReference}`
                          : ""}
                      </p>
                    )}
                    {checkInResult.checkedInAt && (
                      <p className="mt-0.5 text-xs opacity-80">
                        Checked in: {formatDateTimeEt(checkInResult.checkedInAt)}
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* CUSTOMERS */}
          <TabsContent value="customers" className="animate-fade-in space-y-4">
            <Card className="rounded-3xl bg-card py-4 shadow-warm ring-0">
              <CardContent className="px-5">
                <Input
                  value={custSearch}
                  onChange={(e) => setCustSearch(e.target.value)}
                  placeholder="Search customers by name, email or phone"
                  className="max-w-md bg-secondary/55"
                />
              </CardContent>
            </Card>

            <Card className="rounded-3xl bg-card py-5 shadow-warm ring-0">
              <CardContent className="overflow-x-auto px-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead className="text-right">Bookings</TableHead>
                      <TableHead className="text-right">Tickets</TableHead>
                      <TableHead className="text-right">
                        Verified spend
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCustomers.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          className="text-center text-muted-foreground"
                        >
                          No customers yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredCustomers.map((c) => (
                        <TableRow
                          key={c.key}
                          className="cursor-pointer hover:bg-secondary/45"
                          onClick={() => setSelectedCustomer(c)}
                        >
                          <TableCell className="font-medium">{c.name}</TableCell>
                          <TableCell>{c.email}</TableCell>
                          <TableCell className="tabular-nums">
                            {c.phone}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {c.bookingCount}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {c.ticketCount}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            {formatEtb(c.totalConfirmedEtb)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* SETTINGS */}
          <TabsContent value="settings" className="animate-fade-in space-y-6">
            <Card className="rounded-3xl bg-card py-6 shadow-warm ring-0">
              <CardHeader className="px-6">
                <CardTitle className="text-lg font-semibold">
                  Event &amp; payment settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5 px-6">
                <div className="flex items-center justify-between gap-4 rounded-2xl bg-secondary/55 p-4 shadow-warm-sm">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Ticket sales enabled
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Turn off to pause online bookings immediately.
                    </p>
                  </div>
                  <Switch
                    checked={salesEnabled}
                    onCheckedChange={setSalesEnabled}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="set-event-name">Event name</Label>
                    <Input
                      id="set-event-name"
                      value={eventName}
                      onChange={(e) => setEventName(e.target.value)}
                      className="mt-1.5 bg-secondary/55"
                    />
                  </div>
                  <div>
                    <Label htmlFor="set-organizer">Organizer</Label>
                    <Input
                      id="set-organizer"
                      value={organizer}
                      onChange={(e) => setOrganizer(e.target.value)}
                      className="mt-1.5 bg-secondary/55"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="set-venue">Venue</Label>
                    <Input
                      id="set-venue"
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                      className="mt-1.5 bg-secondary/55"
                    />
                  </div>
                  <div>
                    <Label htmlFor="set-start">Starts at (EAT)</Label>
                    <Input
                      id="set-start"
                      type="datetime-local"
                      value={startsAtLocal}
                      onChange={(e) => setStartsAtLocal(e.target.value)}
                      className="mt-1.5 bg-secondary/55"
                    />
                  </div>
                  <div>
                    <Label htmlFor="set-end">Ends at (EAT)</Label>
                    <Input
                      id="set-end"
                      type="datetime-local"
                      value={endsAtLocal}
                      onChange={(e) => setEndsAtLocal(e.target.value)}
                      className="mt-1.5 bg-secondary/55"
                    />
                  </div>
                </div>

                <Separator />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="set-cbe-num">CBE account number</Label>
                    <Input
                      id="set-cbe-num"
                      value={cbeAccountNumber}
                      onChange={(e) => setCbeAccountNumber(e.target.value)}
                      className="mt-1.5 bg-secondary/55"
                    />
                  </div>
                  <div>
                    <Label htmlFor="set-cbe-name">CBE account name</Label>
                    <Input
                      id="set-cbe-name"
                      value={cbeAccountName}
                      onChange={(e) => setCbeAccountName(e.target.value)}
                      className="mt-1.5 bg-secondary/55"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="set-cbe-inst">CBE instructions</Label>
                    <Textarea
                      id="set-cbe-inst"
                      value={cbeInstructions}
                      onChange={(e) => setCbeInstructions(e.target.value)}
                      className="mt-1.5 bg-secondary/55"
                    />
                  </div>
                  <div>
                    <Label htmlFor="set-tb-num">Telebirr number</Label>
                    <Input
                      id="set-tb-num"
                      value={telebirrNumber}
                      onChange={(e) => setTelebirrNumber(e.target.value)}
                      className="mt-1.5 bg-secondary/55"
                    />
                  </div>
                  <div>
                    <Label htmlFor="set-tb-name">Telebirr account name</Label>
                    <Input
                      id="set-tb-name"
                      value={telebirrAccountName}
                      onChange={(e) => setTelebirrAccountName(e.target.value)}
                      className="mt-1.5 bg-secondary/55"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="set-tb-inst">Telebirr instructions</Label>
                    <Textarea
                      id="set-tb-inst"
                      value={telebirrInstructions}
                      onChange={(e) => setTelebirrInstructions(e.target.value)}
                      className="mt-1.5 bg-secondary/55"
                    />
                  </div>
                </div>

                <Button size="lg" disabled={isPending} onClick={handleSaveSettings}>
                  Save event settings
                </Button>
              </CardContent>
            </Card>

            <Card className="rounded-3xl bg-card py-6 shadow-warm ring-0">
              <CardHeader className="px-6">
                <CardTitle className="text-lg font-semibold">
                  Ticket categories
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 px-6">
                {initialData.ticketTypes.map((t) => (
                  <TicketTypeEditor
                    key={t.id}
                    ticketType={t}
                    onSaved={refresh}
                  />
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* LOGS */}
          <TabsContent value="logs" className="animate-fade-in space-y-4">
            <Card className="rounded-3xl bg-card py-6 shadow-warm ring-0">
              <CardHeader className="px-6">
                <CardTitle className="text-base font-semibold">
                  Check-in &amp; ticket scan log
                </CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto px-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Time</TableHead>
                      <TableHead>Ticket code</TableHead>
                      <TableHead>Result</TableHead>
                      <TableHead>Staff</TableHead>
                      <TableHead>Note</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {initialData.checkIns.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="text-center text-muted-foreground"
                        >
                          No scan attempts recorded yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      initialData.checkIns.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="whitespace-nowrap text-xs">
                            {formatDateTimeEt(log.scanned_at)}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {log.ticket_code ?? "—"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                log.result === "admitted"
                                  ? "default"
                                  : log.result === "already_used"
                                    ? "secondary"
                                    : "destructive"
                              }
                            >
                              {log.result.replace("_", " ")}
                            </Badge>
                          </TableCell>
                          <TableCell>{log.scanned_by_name ?? "—"}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {log.note ?? "—"}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Receipt preview dialog */}
      <Dialog
        open={Boolean(receiptPreview)}
        onOpenChange={() => setReceiptPreview(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Payment receipt — {receiptPreview?.booking?.reference}
            </DialogTitle>
            <DialogDescription>
              {receiptPreview?.method === "cbe" ? "CBE" : "Telebirr"} · Ref{" "}
              {receiptPreview?.transaction_reference} ·{" "}
              {receiptPreview ? formatEtb(receiptPreview.amount_etb) : ""}
            </DialogDescription>
          </DialogHeader>
          {receiptPreview?.receipt_signed_url &&
            (receiptPreview.receipt_mime === "application/pdf" ? (
              <iframe
                src={receiptPreview.receipt_signed_url}
                className="h-[60vh] w-full rounded-2xl bg-secondary/40 shadow-warm-sm"
                title="Payment receipt PDF"
              />
            ) : (
              <img
                src={receiptPreview.receipt_signed_url}
                alt="Payment receipt"
                className="max-h-[65vh] w-full rounded-2xl bg-secondary/40 object-contain shadow-warm-sm"
              />
            ))}
        </DialogContent>
      </Dialog>

      {/* Booking detail dialog */}
      <Dialog
        open={Boolean(selectedBooking)}
        onOpenChange={() => setSelectedBooking(null)}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Booking {selectedBooking?.reference}</DialogTitle>
            <DialogDescription>
              {selectedBooking?.customer_name} ·{" "}
              {selectedBooking?.customer_phone} ·{" "}
              {selectedBooking?.customer_email}
            </DialogDescription>
          </DialogHeader>
          {selectedBooking && (
            <div className="space-y-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Category</span>
                <span>
                  {selectedBooking.ticket_type_name} ×{" "}
                  {selectedBooking.quantity}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total</span>
                <span className="font-semibold tabular-nums">
                  {formatEtb(selectedBooking.total_etb)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Referred by</span>
                <span className="text-right">
                  {selectedBooking.referrer_name || selectedBooking.referrer_phone
                    ? [
                        selectedBooking.referrer_name,
                        selectedBooking.referrer_phone,
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : "—"}
                </span>
              </div>
              <Separator />
              <p className="font-medium">
                Payments ({bookingPayments.length})
              </p>
              {bookingPayments.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl bg-secondary/55 p-3 text-xs shadow-warm-sm"
                >
                  <div className="flex justify-between">
                    <span>
                      {p.method === "cbe" ? "CBE" : "Telebirr"} ·{" "}
                      {p.transaction_reference}
                    </span>
                    <Badge variant={paymentBadgeVariant(p.status)}>
                      {p.status}
                    </Badge>
                  </div>
                </div>
              ))}
              <Separator />
              <p className="font-medium">
                Tickets ({bookingTickets.length})
              </p>
              {bookingTickets.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No tickets issued yet.
                </p>
              ) : (
                bookingTickets.map((t) => (
                  <div
                    key={t.id}
                    className="flex justify-between text-xs tabular-nums"
                  >
                    <span>
                      {t.ticket_code} (Attendee #{t.attendee_index})
                    </span>
                    <span>{t.status}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Customer detail dialog */}
      <Dialog
        open={Boolean(selectedCustomer)}
        onOpenChange={() => setSelectedCustomer(null)}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{selectedCustomer?.name}</DialogTitle>
            <DialogDescription>
              {selectedCustomer?.email} · {selectedCustomer?.phone}
            </DialogDescription>
          </DialogHeader>
          {selectedCustomer && (
            <div className="space-y-2.5 text-sm">
              {selectedCustomer.bookings.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-2xl bg-secondary/55 p-3.5 text-xs shadow-warm-sm"
                >
                  <div>
                    <p className="font-semibold tabular-nums">{b.reference}</p>
                    <p className="text-muted-foreground">
                      {b.ticket_type_name} × {b.quantity} ·{" "}
                      {formatDateTimeEt(b.created_at)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">
                      {formatEtb(b.total_etb)}
                    </p>
                    <Badge variant={bookingBadgeVariant(b.status)}>
                      {b.status.replace("_", " ")}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReferrersCard({
  referrers,
}: {
  referrers: AdminDashboardData["referrers"];
}) {
  return (
    <Card className="rounded-3xl bg-card py-6 shadow-warm ring-0">
      <CardHeader className="px-6">
        <CardTitle className="text-base font-semibold">
          Approved attendees per referrer
        </CardTitle>
        <CardDescription>
          Count of attendees from confirmed reservations, grouped by referral
          person.
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto px-6">
        {referrers.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No referral bookings yet.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Referrer</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead className="text-right">
                  Approved attendees
                </TableHead>
                <TableHead className="text-right">Confirmed bookings</TableHead>
                <TableHead className="text-right">Total bookings</TableHead>
                <TableHead className="text-right">Verified revenue</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {referrers.map((r) => (
                <TableRow key={r.key}>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell className="tabular-nums">{r.phone}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {r.approvedAttendees}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.confirmedBookings}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.totalBookings}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {formatEtb(r.verifiedRevenueEtb)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  highlight = false,
}: {
  label: string;
  value: string;
  icon: typeof Ticket;
  highlight?: boolean;
}) {
  return (
    <Card
      className={cn(
        "hover-lift rounded-3xl py-5 shadow-warm ring-0",
        highlight ? "bg-primary text-primary-foreground" : "bg-card",
      )}
    >
      <CardContent className="flex items-start justify-between gap-3 px-5">
        <div className="min-w-0">
          <p
            className={cn(
              "text-xs",
              highlight ? "text-primary-foreground/80" : "text-muted-foreground",
            )}
          >
            {label}
          </p>
          <p
            className={cn(
              "mt-1.5 text-xl font-bold whitespace-nowrap tabular-nums sm:text-2xl",
              highlight ? "text-primary-foreground" : "text-foreground",
            )}
          >
            {value}
          </p>
        </div>
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full",
            highlight
              ? "bg-primary-foreground/15 text-primary-foreground"
              : "bg-secondary text-primary",
          )}
          aria-hidden="true"
        >
          <Icon className="size-4" />
        </span>
      </CardContent>
    </Card>
  );
}

function TicketTypeEditor({
  ticketType,
  onSaved,
}: {
  ticketType: AdminTicketType;
  onSaved: () => void;
}) {
  const [priceEtb, setPriceEtb] = useState(String(ticketType.price_etb));
  const [note, setNote] = useState(ticketType.note ?? "");
  const [salesStartLocal, setSalesStartLocal] = useState(
    toEatInputValue(ticketType.sales_start_at),
  );
  const [salesEndLocal, setSalesEndLocal] = useState(
    toEatInputValue(ticketType.sales_end_at),
  );
  const [isActive, setIsActive] = useState(ticketType.is_active);
  const [saving, startSave] = useTransition();
  const saveLockRef = useRef(false);

  function save() {
    if (saveLockRef.current || saving) return;
    const parsedPrice = Number(priceEtb);
    if (!Number.isInteger(parsedPrice) || parsedPrice < 0) {
      toast.error("Price must be a non-negative whole number.");
      return;
    }
    saveLockRef.current = true;
    startSave(async () => {
      try {
        const res = await updateTicketTypeAction({
          id: ticketType.id,
          priceEtb: parsedPrice,
          isActive,
          note: note || null,
          salesStartLocal,
          salesEndLocal,
        });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(`Saved ${ticketType.name}.`);
        onSaved();
      } finally {
        saveLockRef.current = false;
      }
    });
  }

  return (
    <div className="space-y-3 rounded-2xl bg-secondary/50 p-4 shadow-warm-sm">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-foreground">{ticketType.name}</p>
          <p className="text-xs text-muted-foreground">slug: {ticketType.slug}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Active</span>
          <Switch checked={isActive} onCheckedChange={setIsActive} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Label>Price (ETB)</Label>
          <Input
            type="number"
            min={0}
            value={priceEtb}
            onChange={(e) => setPriceEtb(e.target.value)}
            className="mt-1.5 h-9 bg-card"
          />
        </div>
        <div>
          <Label>Note</Label>
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="mt-1.5 h-9 bg-card"
          />
        </div>
        <div>
          <Label>Sales start (EAT)</Label>
          <Input
            type="datetime-local"
            value={salesStartLocal}
            onChange={(e) => setSalesStartLocal(e.target.value)}
            className="mt-1.5 h-9 bg-card"
          />
        </div>
        <div>
          <Label>Sales end (EAT)</Label>
          <Input
            type="datetime-local"
            value={salesEndLocal}
            onChange={(e) => setSalesEndLocal(e.target.value)}
            className="mt-1.5 h-9 bg-card"
          />
        </div>
      </div>
      <Button size="sm" disabled={saving} onClick={save}>
        Save {ticketType.name}
      </Button>
    </div>
  );
}
