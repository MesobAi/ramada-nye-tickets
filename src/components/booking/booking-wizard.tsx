"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Landmark,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  ReceiptText,
  ShieldCheck,
  Smartphone,
  Ticket,
  X,
} from "lucide-react";
import { submitBooking } from "@/app/actions/booking";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useHalfMinuteClock } from "@/hooks/use-clock";
import { isPlaceholderAsset } from "@/lib/assets";
import {
  formatDateTimeEt,
  formatEtb,
  getTicketAvailability,
  type PaymentMethodId,
} from "@/lib/event";
import {
  DEFAULT_PAYMENT_CONFIG,
  type PaymentConfig,
} from "@/lib/payment-config";
import {
  MAX_RECEIPT_BYTES,
  RECEIPT_ACCEPT_ATTR,
  formatBytes,
  isAllowedReceiptMime,
} from "@/lib/receipts";
import { MAX_TICKETS_PER_BOOKING, type PublicTicketType } from "@/lib/tickets";
import { cn } from "@/lib/utils";
import {
  validateCustomerDetails,
  validatePaymentStep,
  type BookingFields,
  type FieldErrors,
} from "@/lib/validation";
import { useBookingTier } from "./booking-provider";
import { BookingSummary } from "./booking-summary";

type Step = 1 | 2 | 3;
type AllErrors = FieldErrors<BookingFields> & { receipt?: string };

const STEPS: Array<{ id: Step; title: string }> = [
  { id: 1, title: "Tickets" },
  { id: 2, title: "Your Details" },
  { id: 3, title: "Payment" },
];

function availabilityLabel(type: PublicTicketType, now: Date | null): string {
  if (!now) return "Checking…";
  const availability = getTicketAvailability(type, now);
  if (availability.available) return "Available now";
  if (availability.reason === "not_started") {
    return type.salesStartAt
      ? `Opens ${formatDateTimeEt(type.salesStartAt)}`
      : "Not yet open";
  }
  if (availability.reason === "ended") return "Registration closed";
  return "Unavailable";
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs text-destructive">
      {message}
    </p>
  );
}

export function BookingWizard({
  ticketTypes,
  payments = DEFAULT_PAYMENT_CONFIG,
  salesEnabled = true,
}: {
  ticketTypes: PublicTicketType[];
  payments?: PaymentConfig;
  salesEnabled?: boolean;
}) {
  const router = useRouter();
  const { selectedSlug, setSelectedSlug } = useBookingTier();
  const nowMs = useHalfMinuteClock();
  const now = nowMs === null ? null : new Date(nowMs);

  const [step, setStep] = useState<Step>(1);
  const [quantity, setQuantity] = useState(1);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId | "">("");
  const [transactionReference, setTransactionReference] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [errors, setErrors] = useState<AllErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const honeypotRef = useRef<HTMLInputElement>(null);

  const activeTypes = useMemo(
    () => ticketTypes.filter((type) => type.isActive),
    [ticketTypes],
  );
  const selectedType = activeTypes.find((type) => type.slug === selectedSlug);
  const availability = now && selectedType
    ? getTicketAvailability(selectedType, now)
    : null;
  const canBookSelected =
    salesEnabled && Boolean(selectedType) && Boolean(availability?.available);
  const totalEtb = selectedType ? selectedType.priceEtb * quantity : 0;

  const previewUrl = useMemo(() => {
    if (receipt && isAllowedReceiptMime(receipt.type)) {
      return URL.createObjectURL(receipt);
    }
    return null;
  }, [receipt]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const activePayment = paymentMethod ? payments[paymentMethod] : null;

  function scrollToWizard() {
    window.requestAnimationFrame(() => {
      cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function clearError(key: keyof AllErrors) {
    setFormError(null);
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function goToStep(next: Step) {
    setErrors({});
    setFormError(null);
    setStep(next);
    scrollToWizard();
  }

  function handleContinueFromTickets() {
    if (!canBookSelected) {
      setErrors({ ticketSlug: "Choose an available ticket category to continue." });
      return;
    }
    goToStep(2);
  }

  function handleContinueFromDetails() {
    const nextErrors = validateCustomerDetails({ fullName, email, phone });
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    goToStep(3);
  }

  function handleBack() {
    setErrors({});
    setFormError(null);
    if (step > 1) {
      setStep((step - 1) as Step);
      scrollToWizard();
    }
  }

  function handleReceiptChange(file: File | null) {
    clearError("receipt");
    if (!file) {
      setReceipt(null);
      return;
    }
    if (!isAllowedReceiptMime(file.type)) {
      setReceipt(null);
      setErrors((prev) => ({
        ...prev,
        receipt: "Upload a JPEG, PNG or WebP image, or a PDF file.",
      }));
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      setReceipt(null);
      setErrors((prev) => ({
        ...prev,
        receipt: "Receipt is too large. The maximum size is 5 MB.",
      }));
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setReceipt(file);
  }

  function removeReceipt() {
    setReceipt(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Couldn't copy automatically — please copy it manually.");
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    const nextErrors: AllErrors = {
      ...validatePaymentStep({
        paymentMethod: paymentMethod as PaymentMethodId,
        transactionReference,
      }),
    };
    if (!paymentMethod) nextErrors.paymentMethod = "Choose CBE or Telebirr.";
    if (!receipt) {
      nextErrors.receipt = "Attach a clear photo or PDF of your payment receipt.";
    } else if (!isAllowedReceiptMime(receipt.type)) {
      nextErrors.receipt = "Upload a JPEG, PNG or WebP image, or a PDF file.";
    } else if (receipt.size > MAX_RECEIPT_BYTES) {
      nextErrors.receipt = "Receipt is too large. The maximum size is 5 MB.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError("Please fix the highlighted fields before submitting.");
      return;
    }

    setErrors({});
    setFormError(null);

    const formData = new FormData();
    formData.set("fullName", fullName);
    formData.set("email", email);
    formData.set("phone", phone);
    formData.set("ticketSlug", selectedSlug);
    formData.set("quantity", String(quantity));
    formData.set("paymentMethod", paymentMethod);
    formData.set("transactionReference", transactionReference);
    formData.set("website", honeypotRef.current?.value ?? "");
    if (receipt) formData.set("receipt", receipt, receipt.name);

    startTransition(async () => {
      try {
        const result = await submitBooking(formData);
        if (result.ok) {
          toast.success("Reservation received — pending payment verification.");
          router.push(`/booking/${result.token}`);
          return;
        }
        const fieldErrors = (result.fieldErrors ?? {}) as AllErrors;
        setErrors(fieldErrors);
        setFormError(result.error);
        if (fieldErrors.fullName || fieldErrors.email || fieldErrors.phone) {
          setStep(2);
        } else if (fieldErrors.ticketSlug) {
          setStep(1);
        }
        scrollToWizard();
        toast.error(result.error);
      } catch {
        setFormError(
          "Something went wrong while submitting your reservation. Check your connection and try again.",
        );
        toast.error("Submission failed. Please try again.");
      }
    });
  }

  return (
    <section
      id="booking"
      aria-labelledby="booking-heading"
      className="relative scroll-mt-24 py-24 sm:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(55rem_30rem_at_20%_10%,rgba(201,163,93,0.09),transparent_65%)]"
      />
      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow justify-center">Reservations</p>
          <h2
            id="booking-heading"
            className="mt-5 font-display text-4xl leading-[1.05] font-medium text-champagne sm:text-5xl lg:text-6xl"
          >
            Reserve your{" "}
            <span className="text-gold-gradient italic">night.</span>
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">
            Three quick steps. Your seats are confirmed and your QR tickets are
            issued only after our team verifies your payment.
          </p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
          {/* Wizard card */}
          <div
            ref={cardRef}
            className="glass-card scroll-mt-28 rounded-[1.9rem] p-5 sm:p-8"
          >
            {activeTypes.length === 0 || !salesEnabled ? (
              <div className="flex flex-col items-center gap-4 py-12 text-center">
                <span className="flex size-14 items-center justify-center rounded-full border border-gold/25 bg-gold/[0.06] text-gold">
                  <Ticket className="size-6" aria-hidden="true" />
                </span>
                <h3 className="font-display text-3xl font-medium text-champagne">
                  Ticket sales are paused
                </h3>
                <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                  Online reservations are not open right now. Please check back
                  shortly or contact Talent Bridge Ethiopia for assistance.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                {/* Honeypot for bots */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="website">Leave this field empty</label>
                  <input
                    ref={honeypotRef}
                    id="website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>

                {/* Step indicator */}
                <ol aria-label="Booking steps" className="flex items-center gap-2 sm:gap-3">
                  {STEPS.map((item, index) => {
                    const state =
                      item.id < step
                        ? "done"
                        : item.id === step
                          ? "current"
                          : "upcoming";
                    return (
                      <li
                        key={item.id}
                        className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (item.id < step) goToStep(item.id);
                          }}
                          disabled={item.id >= step}
                          aria-current={item.id === step ? "step" : undefined}
                          className="flex min-w-0 items-center gap-2.5 rounded-full text-left disabled:cursor-default"
                        >
                          <span
                            className={cn(
                              "flex size-8 shrink-0 items-center justify-center rounded-full border font-display text-base font-semibold transition-colors",
                              state === "current"
                                ? "border-gold bg-gold-gradient text-primary-foreground"
                                : state === "done"
                                  ? "border-gold/50 bg-gold/10 text-gold"
                                  : "border-gold/20 text-muted-foreground",
                            )}
                          >
                            {state === "done" ? (
                              <Check className="size-4" aria-hidden="true" />
                            ) : (
                              item.id
                            )}
                            <span className="sr-only">
                              {state === "done" ? "Completed: " : ""}
                              {item.title}
                            </span>
                          </span>
                          <span
                            className={cn(
                              "truncate text-[0.64rem] font-semibold tracking-[0.16em] uppercase sm:text-xs",
                              state === "current"
                                ? "text-champagne"
                                : "text-muted-foreground",
                            )}
                            aria-hidden="true"
                          >
                            {item.title}
                          </span>
                        </button>
                        {index < STEPS.length - 1 && (
                          <span
                            aria-hidden="true"
                            className="h-px min-w-2 flex-1 bg-gold/15"
                          />
                        )}
                      </li>
                    );
                  })}
                </ol>

                <div className="hairline-gold my-7 h-px" />

                {/* ------------------------------ STEP 1 */}{" "}
                {step === 1 && (
                  <div className="animate-fade-in">
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="font-display text-3xl font-medium text-champagne">
                        Choose your ticket
                      </h3>
                      <span className="text-xs text-muted-foreground">Step 1 of 3</span>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Prices are per ticket and confirmed again securely when
                      you submit.
                    </p>

                    <div
                      role="radiogroup"
                      aria-label="Ticket category"
                      className="mt-6 grid gap-3 sm:grid-cols-2"
                    >
                      {activeTypes.map((type) => {
                        const typeAvailability = now
                          ? getTicketAvailability(type, now)
                          : null;
                        const isAvailable = Boolean(typeAvailability?.available);
                        const selected = selectedSlug === type.slug;
                        return (
                          <button
                            key={type.slug}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            disabled={!isAvailable}
                            onClick={() => {
                              setSelectedSlug(type.slug);
                              clearError("ticketSlug");
                            }}
                            className={cn(
                              "relative rounded-2xl border p-4 text-left transition-all duration-200",
                              selected
                                ? "border-gold/70 bg-gold/[0.08] ring-1 ring-gold/30"
                                : "border-gold/15 bg-background/40 hover:border-gold/40",
                              !isAvailable &&
                                "cursor-not-allowed opacity-55 hover:border-gold/15",
                            )}
                          >
                            <span className="flex items-start justify-between gap-3">
                              <span className="min-w-0">
                                <span className="block font-display text-xl leading-tight font-medium text-champagne">
                                  {type.name}
                                </span>
                                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                                  {type.description}
                                </span>
                              </span>
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                                  selected
                                    ? "border-gold bg-gold-gradient text-primary-foreground"
                                    : "border-gold/30",
                                )}
                              >
                                {selected && <Check className="size-3" />}
                              </span>
                            </span>
                            <span className="mt-4 flex flex-wrap items-center justify-between gap-2">
                              <span className="tabular font-display text-2xl font-semibold text-gold-gradient">
                                {formatEtb(type.priceEtb)}
                              </span>
                              <span
                                className={cn(
                                  "text-[0.68rem] font-medium",
                                  isAvailable
                                    ? "text-emerald-300/85"
                                    : "text-muted-foreground",
                                )}
                              >
                                {availabilityLabel(type, now)}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <FieldError id="ticketSlug-error" message={errors.ticketSlug} />

                    {/* Quantity */}
                    <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-gold/15 bg-background/40 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                      <div>
                        <p className="text-sm font-semibold text-champagne">
                          Number of tickets
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Up to {MAX_TICKETS_PER_BOOKING} tickets per reservation.
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Button
                          type="button"
                          variant="outlineGold"
                          size="icon-lg"
                          className="rounded-full"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          disabled={quantity <= 1}
                          aria-label="Decrease ticket quantity"
                        >
                          <Minus aria-hidden="true" />
                        </Button>
                        <output
                          aria-live="polite"
                          aria-label={`Quantity: ${quantity}`}
                          className="tabular w-10 text-center font-display text-3xl leading-none font-semibold text-champagne"
                        >
                          {quantity}
                        </output>
                        <Button
                          type="button"
                          variant="outlineGold"
                          size="icon-lg"
                          className="rounded-full"
                          onClick={() =>
                            setQuantity((q) =>
                              Math.min(MAX_TICKETS_PER_BOOKING, q + 1),
                            )
                          }
                          disabled={quantity >= MAX_TICKETS_PER_BOOKING}
                          aria-label="Increase ticket quantity"
                        >
                          <Plus aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    {selectedType && (
                      <p className="mt-4 text-sm text-muted-foreground">
                        {selectedType.name} × {quantity} ={" "}
                        <span className="tabular font-semibold text-gold">
                          {formatEtb(totalEtb)}
                        </span>
                      </p>
                    )}

                    <div className="mt-7 flex justify-end">
                      <Button
                        type="button"
                        variant="gold"
                        size="xl"
                        onClick={handleContinueFromTickets}
                        disabled={now === null || !canBookSelected}
                        className="w-full sm:w-auto"
                      >
                        Continue to Details
                        <ArrowRight aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* ------------------------------ STEP 2 */}{" "}
                {step === 2 && (
                  <div className="animate-fade-in">
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="font-display text-3xl font-medium text-champagne">
                        Your details
                      </h3>
                      <span className="text-xs text-muted-foreground">Step 2 of 3</span>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      We&apos;ll use these details to match your payment and
                      issue your ticket. Double-check them before continuing.
                    </p>

                    <div className="mt-6 grid gap-5">
                      <div>
                        <Label
                          htmlFor="fullName"
                          className="text-sm font-medium text-champagne"
                        >
                          Full name <span className="text-gold">*</span>
                        </Label>
                        <Input
                          id="fullName"
                          name="fullName"
                          autoComplete="name"
                          placeholder="e.g. Selam Bekele"
                          value={fullName}
                          onChange={(e) => {
                            setFullName(e.target.value);
                            clearError("fullName");
                          }}
                          aria-invalid={Boolean(errors.fullName)}
                          aria-describedby={
                            errors.fullName ? "fullName-error" : undefined
                          }
                          className="mt-2 h-12 rounded-xl border-gold/20 bg-background/50 px-4 text-base sm:text-sm"
                        />
                        <FieldError id="fullName-error" message={errors.fullName} />
                      </div>

                      <div className="grid gap-5 sm:grid-cols-2">
                        <div>
                          <Label
                            htmlFor="phone"
                            className="text-sm font-medium text-champagne"
                          >
                            Phone number <span className="text-gold">*</span>
                          </Label>
                          <Input
                            id="phone"
                            name="phone"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            placeholder="09XX XXX XXX"
                            value={phone}
                            onChange={(e) => {
                              setPhone(e.target.value);
                              clearError("phone");
                            }}
                            aria-invalid={Boolean(errors.phone)}
                            aria-describedby={
                              errors.phone ? "phone-error" : undefined
                            }
                            className="mt-2 h-12 rounded-xl border-gold/20 bg-background/50 px-4 text-base sm:text-sm"
                          />
                          <FieldError id="phone-error" message={errors.phone} />
                        </div>

                        <div>
                          <Label
                            htmlFor="email"
                            className="text-sm font-medium text-champagne"
                          >
                            Email address <span className="text-gold">*</span>
                          </Label>
                          <Input
                            id="email"
                            name="email"
                            type="email"
                            inputMode="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              clearError("email");
                            }}
                            aria-invalid={Boolean(errors.email)}
                            aria-describedby={
                              errors.email ? "email-error" : undefined
                            }
                            className="mt-2 h-12 rounded-xl border-gold/20 bg-background/50 px-4 text-base sm:text-sm"
                          />
                          <FieldError id="email-error" message={errors.email} />
                        </div>
                      </div>
                    </div>

                    <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                      <ShieldCheck
                        className="mt-0.5 size-4 shrink-0 text-gold/80"
                        aria-hidden="true"
                      />
                      Your details are used only to manage this reservation and
                      verify your payment.
                    </p>

                    <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                      <Button
                        type="button"
                        variant="outlineGold"
                        size="xl"
                        onClick={handleBack}
                        className="w-full sm:w-auto"
                      >
                        <ArrowLeft aria-hidden="true" />
                        Back
                      </Button>
                      <Button
                        type="button"
                        variant="gold"
                        size="xl"
                        onClick={handleContinueFromDetails}
                        className="w-full sm:w-auto"
                      >
                        Continue to Payment
                        <ArrowRight aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* ------------------------------ STEP 3 */}{" "}
                {step === 3 && (
                  <div className="animate-fade-in">
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="font-display text-3xl font-medium text-champagne">
                        Payment
                      </h3>
                      <span className="text-xs text-muted-foreground">Step 3 of 3</span>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Pay <span className="tabular font-semibold text-gold">{formatEtb(totalEtb)}</span>{" "}
                      using one of the methods below, then submit your payment
                      details for verification.
                    </p>

                    {/* Method picker */}
                    <div className="mt-6">
                      <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
                        Select payment method
                      </p>
                      <div
                        role="radiogroup"
                        aria-label="Payment method"
                        className="mt-3 grid gap-3 sm:grid-cols-2"
                      >
                        {(Object.keys(payments) as PaymentMethodId[]).map((id) => {
                          const method = payments[id];
                          const Icon = id === "cbe" ? Landmark : Smartphone;
                          const selected = paymentMethod === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => {
                                setPaymentMethod(id);
                                clearError("paymentMethod");
                              }}
                              className={cn(
                                "flex items-center gap-3 rounded-2xl border p-4 text-left transition-all duration-200",
                                selected
                                  ? "border-gold/70 bg-gold/[0.08] ring-1 ring-gold/30"
                                  : "border-gold/15 bg-background/40 hover:border-gold/40",
                              )}
                            >
                              <span
                                className={cn(
                                  "flex size-11 shrink-0 items-center justify-center rounded-full border",
                                  selected
                                    ? "border-gold/60 bg-gold/15 text-gold"
                                    : "border-gold/20 bg-gold/[0.04] text-gold/80",
                                )}
                              >
                                <Icon className="size-5" aria-hidden="true" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm leading-snug font-semibold text-champagne">
                                  {method.label}
                                </span>
                                <span className="mt-0.5 block text-xs text-muted-foreground">
                                  {id === "cbe" ? "Bank transfer" : "Mobile money"}
                                </span>
                              </span>
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "flex size-5 shrink-0 items-center justify-center rounded-full border",
                                  selected
                                    ? "border-gold bg-gold-gradient text-primary-foreground"
                                    : "border-gold/30",
                                )}
                              >
                                {selected && <Check className="size-3" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <FieldError
                        id="paymentMethod-error"
                        message={errors.paymentMethod}
                      />
                    </div>

                    {/* Instructions for the selected method */}
                    {activePayment && (
                      <div className="animate-fade-in mt-5 overflow-hidden rounded-2xl border border-gold/20 bg-[linear-gradient(160deg,rgba(201,163,93,0.09),rgba(10,10,12,0.65))]">
                        <div className="grid gap-6 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-6">
                          <div className="min-w-0">
                            <p className="text-[0.62rem] font-semibold tracking-[0.24em] text-gold uppercase">
                              How to pay with {activePayment.shortLabel}
                            </p>
                            <ol className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
                              <li>
                                1. Send the exact total of{" "}
                                <strong className="tabular font-semibold text-champagne">
                                  {formatEtb(totalEtb)}
                                </strong>{" "}
                                for {quantity}{" "}
                                {quantity === 1 ? "ticket" : "tickets"}.
                              </li>
                              <li>
                                2.{" "}
                                {activePayment.id === "cbe"
                                  ? "Transfer to the CBE account"
                                  : "Send to the Telebirr number"}{" "}
                                below.
                              </li>
                            </ol>

                            <div className="mt-4 flex flex-wrap items-center gap-2">
                              <div className="rounded-xl border border-gold/20 bg-background/60 px-4 py-3">
                                <p className="text-[0.58rem] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
                                  {activePayment.id === "cbe"
                                    ? "Account number"
                                    : "Telebirr number"}
                                </p>
                                <p className="tabular mt-1 font-mono text-lg font-semibold tracking-wider text-champagne sm:text-xl">
                                  {activePayment.accountNumber}
                                </p>
                              </div>
                              <Button
                                type="button"
                                variant="outlineGold"
                                size="sm"
                                className="h-9 rounded-full"
                                onClick={() =>
                                  copyText(
                                    activePayment.accountNumber,
                                    activePayment.id === "cbe"
                                      ? "Account number"
                                      : "Telebirr number",
                                  )
                                }
                              >
                                <Copy aria-hidden="true" />
                                Copy
                              </Button>
                            </div>
                            {activePayment.accountName && (
                              <p className="mt-2 text-xs text-muted-foreground">
                                Account name:{" "}
                                <span className="text-foreground/90">
                                  {activePayment.accountName}
                                </span>
                              </p>
                            )}

                            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                              {activePayment.instructions}
                            </p>
                          </div>

                          <div className="mx-auto w-full max-w-[185px] sm:mx-0 sm:w-[168px]">
                            <div className="overflow-hidden rounded-2xl border border-gold/25 bg-black/40 p-1.5">
                              <img
                                src={activePayment.qrUrl}
                                alt={
                                  isPlaceholderAsset(activePayment.qrUrl)
                                    ? `${activePayment.shortLabel} payment QR placeholder — official QR image coming soon`
                                    : `${activePayment.shortLabel} payment QR code`
                                }
                                width={640}
                                height={640}
                                className="aspect-square w-full rounded-xl object-contain"
                              />
                            </div>
                            <p className="mt-2 text-center text-[0.65rem] leading-relaxed text-muted-foreground">
                              {isPlaceholderAsset(activePayment.qrUrl)
                                ? "Official QR coming soon — use the number above."
                                : `Scan with ${activePayment.shortLabel}`}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Transaction reference + receipt */}
                    <div className="mt-6 grid gap-5">
                      <div>
                        <Label
                          htmlFor="transactionReference"
                          className="text-sm font-medium text-champagne"
                        >
                          Transaction reference <span className="text-gold">*</span>
                        </Label>
                        <Input
                          id="transactionReference"
                          name="transactionReference"
                          autoComplete="off"
                          spellCheck={false}
                          placeholder="e.g. FT2612310012AB or TB123456789"
                          value={transactionReference}
                          onChange={(e) => {
                            setTransactionReference(e.target.value);
                            clearError("transactionReference");
                          }}
                          maxLength={80}
                          aria-invalid={Boolean(errors.transactionReference)}
                          aria-describedby={
                            errors.transactionReference
                              ? "transactionReference-error"
                              : "transactionReference-hint"
                          }
                          className="mt-2 h-12 rounded-xl border-gold/20 bg-background/50 px-4 text-base sm:text-sm"
                        />
                        <p
                          id="transactionReference-hint"
                          className="mt-1.5 text-xs text-muted-foreground"
                        >
                          Find this on your CBE or Telebirr confirmation message
                          or receipt.
                        </p>
                        <FieldError
                          id="transactionReference-error"
                          message={errors.transactionReference}
                        />
                      </div>

                      <div>
                        <Label
                          htmlFor="receipt"
                          className="text-sm font-medium text-champagne"
                        >
                          Payment receipt <span className="text-gold">*</span>
                        </Label>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          JPEG, PNG, WebP or PDF · up to 5 MB. A screenshot is
                          fine as long as the amount and reference are readable.
                        </p>
                        <div
                          className={cn(
                            "mt-2 rounded-2xl border border-dashed p-3 transition-colors",
                            errors.receipt
                              ? "border-destructive/60 bg-destructive/5"
                              : "border-gold/25 bg-background/40 hover:border-gold/45",
                          )}
                        >
                          <Input
                            ref={fileInputRef}
                            id="receipt"
                            name="receipt"
                            type="file"
                            accept={RECEIPT_ACCEPT_ATTR}
                            onChange={(e) =>
                              handleReceiptChange(e.target.files?.[0] ?? null)
                            }
                            aria-invalid={Boolean(errors.receipt)}
                            aria-describedby={
                              errors.receipt ? "receipt-error" : undefined
                            }
                            className="h-auto cursor-pointer border-0 bg-transparent p-0 text-sm text-muted-foreground shadow-none file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-gold/15 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-champagne hover:file:bg-gold/25 focus-visible:ring-0"
                          />
                          {receipt && (
                            <div className="mt-3 flex items-center gap-3 rounded-xl border border-gold/15 bg-card/80 p-2.5">
                              {previewUrl ? (
                                <img
                                  src={previewUrl}
                                  alt="Selected payment receipt preview"
                                  className="size-12 shrink-0 rounded-lg border border-gold/15 object-cover"
                                />
                              ) : (
                                <span className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-gold/15 bg-background/60 text-gold">
                                  <ReceiptText className="size-5" aria-hidden="true" />
                                </span>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-champagne">
                                  {receipt.name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {formatBytes(receipt.size)} ·{" "}
                                  {receipt.type === "application/pdf"
                                    ? "PDF document"
                                    : "Image"}
                                </p>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={removeReceipt}
                                aria-label="Remove selected receipt"
                              >
                                <X aria-hidden="true" />
                              </Button>
                            </div>
                          )}
                        </div>
                        <FieldError id="receipt-error" message={errors.receipt} />
                      </div>
                    </div>

                    {formError && (
                      <div
                        role="alert"
                        className="mt-5 flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-rose-200"
                      >
                        <AlertCircle
                          className="mt-0.5 size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{formError}</span>
                      </div>
                    )}

                    <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <Button
                        type="button"
                        variant="outlineGold"
                        size="xl"
                        onClick={handleBack}
                        disabled={isPending}
                        className="w-full sm:w-auto"
                      >
                        <ArrowLeft aria-hidden="true" />
                        Back
                      </Button>
                      <Button
                        type="submit"
                        variant="gold"
                        size="xl"
                        disabled={isPending}
                        className="w-full sm:w-auto"
                      >
                        {isPending ? (
                          <>
                            <Loader2 className="animate-spin" aria-hidden="true" />
                            Submitting…
                          </>
                        ) : (
                          <>
                            <Lock aria-hidden="true" />
                            Submit for Verification
                          </>
                        )}
                      </Button>
                    </div>

                    <p className="mt-4 flex items-start justify-center gap-2 text-center text-xs leading-relaxed text-muted-foreground">
                      <CheckCircle2
                        className="mt-0.5 size-3.5 shrink-0 text-gold/80"
                        aria-hidden="true"
                      />
                      Your payment stays pending until verified. Save the booking
                      link you receive next to track approval and download your
                      QR tickets.
                    </p>
                  </div>
                )}
              </form>
            )}
          </div>

          {/* Summary */}
          <div className="lg:sticky lg:top-28">
            <BookingSummary
              ticket={selectedType}
              quantity={quantity}
              available={canBookSelected}
            />
            <div className="mt-4 hidden grid-cols-3 gap-2 text-center lg:grid">
              <div className="rounded-xl border border-gold/12 bg-card/60 px-2 py-3">
                <CalendarDays className="mx-auto size-4 text-gold" aria-hidden="true" />
                <p className="mt-1.5 text-[0.62rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  31 Dec 2026
                </p>
              </div>
              <div className="rounded-xl border border-gold/12 bg-card/60 px-2 py-3">
                <Clock3 className="mx-auto size-4 text-gold" aria-hidden="true" />
                <p className="mt-1.5 text-[0.62rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  6 PM – Midnight
                </p>
              </div>
              <div className="rounded-xl border border-gold/12 bg-card/60 px-2 py-3">
                <MapPin className="mx-auto size-4 text-gold" aria-hidden="true" />
                <p className="mt-1.5 text-[0.62rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  Ramada Hotel
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
