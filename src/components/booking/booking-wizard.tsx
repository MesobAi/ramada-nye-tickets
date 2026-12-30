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
  Check,
  CheckCircle2,
  Copy,
  Landmark,
  Loader2,
  Lock,
  ReceiptText,
  ShieldCheck,
  Smartphone,
  Ticket,
  X,
} from "lucide-react";
import { submitBooking } from "@/app/actions/booking";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useHalfMinuteClock } from "@/hooks/use-clock";
import {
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
import { type PublicTicketType } from "@/lib/tickets";
import { cn } from "@/lib/utils";
import {
  validateCustomerDetails,
  validatePaymentStep,
  type BookingFields,
  type FieldErrors,
} from "@/lib/validation";
import { useBookingTier } from "./booking-provider";

type Step = 1 | 2 | 3;
type AllErrors = FieldErrors<BookingFields> & {
  receipt?: string;
  attendeeNames?: string;
  attendeeName_0?: string;
  attendeeName_1?: string;
};

const STEPS: Array<{ id: Step; title: string }> = [
  { id: 1, title: "Attendees" },
  { id: 2, title: "Details" },
  { id: 3, title: "Payment" },
];

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs font-medium text-destructive">
      {message}
    </p>
  );
}

function CompactTotalBar({
  ticketName,
  quantity,
  totalEtb,
  available,
}: {
  ticketName: string | undefined;
  quantity: number;
  totalEtb: number;
  available: boolean;
}) {
  return (
    <aside
      aria-label="Reservation summary"
      className="mt-6 flex items-center justify-between gap-3 rounded-2xl bg-secondary/75 px-4 py-3 shadow-warm-sm"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs text-muted-foreground sm:text-sm">
          {ticketName ? (
            <>
              {ticketName} × {quantity}{" "}
              {quantity === 1 ? "attendee" : "attendees"}
            </>
          ) : (
            "Select an available ticket above"
          )}
        </p>
        {!available && ticketName && (
          <p className="mt-0.5 text-xs font-medium text-destructive">
            This ticket category is not open right now.
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-baseline gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">Total</span>
        <span className="text-base font-bold whitespace-nowrap tabular-nums text-foreground sm:text-lg">
          {formatEtb(totalEtb)}
        </span>
      </div>
    </aside>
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
  const {
    selectedSlug,
    selectedQuantity: quantity,
    setSelectedQuantity: setQuantity,
  } = useBookingTier();
  const nowMs = useHalfMinuteClock();
  const now = nowMs === null ? null : new Date(nowMs);

  const [step, setStep] = useState<Step>(1);
  const [fullName, setFullName] = useState("");
  const [attendeeNames, setAttendeeNames] = useState<[string, string]>(["", ""]);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [referrerName, setReferrerName] = useState("");
  const [referrerPhone, setReferrerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId | "">("");
  const [transactionReference, setTransactionReference] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [errors, setErrors] = useState<AllErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [submitPhase, setSubmitPhase] = useState<"idle" | "uploading" | "saving">("idle");
  const [isPending, startTransition] = useTransition();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const honeypotRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);

  const activeTypes = useMemo(
    () => ticketTypes.filter((type) => type.isActive),
    [ticketTypes],
  );
  const selectedType = activeTypes.find((type) => type.slug === selectedSlug);
  const availability =
    now && selectedType ? getTicketAvailability(selectedType, now) : null;
  const canBookSelected =
    salesEnabled && Boolean(selectedType) && Boolean(availability?.available);
  const totalEtb = selectedType ? selectedType.priceEtb * quantity : 0;

  const previewUrl = useMemo(() => {
    if (
      receipt &&
      isAllowedReceiptMime(receipt.type) &&
      receipt.type !== "application/pdf"
    ) {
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

  function scrollToTickets() {
    window.requestAnimationFrame(() => {
      document
        .getElementById("tickets")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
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
      setErrors({
        ticketSlug: "Choose an available ticket category above to continue.",
      });
      return;
    }
    goToStep(2);
  }

  function handleContinueFromDetails() {
    const nextErrors = validateCustomerDetails({
      fullName,
      email,
      phone,
      attendeeNames: attendeeNames.slice(0, quantity),
      referrerName,
      referrerPhone,
    });
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors as AllErrors);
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

  async function uploadReceiptDirect(file: File): Promise<{
    path: string;
    mime: string;
    proof: string;
  }> {
    // 1. Request a short-lived signed upload URL + HMAC proof from our server.
    let ticketRes: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        ticketRes = await fetch("/api/receipts/upload-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mime: file.type, size: file.size }),
        });
        if (ticketRes.ok || ticketRes.status < 500) break;
      } catch (err) {
        if (attempt === 1) throw err;
      }
      await new Promise((r) => setTimeout(r, 400));
    }

    if (!ticketRes) {
      throw new Error("Network error while preparing receipt upload.");
    }

    const ticketData = (await ticketRes.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      path?: string;
      signedUrl?: string;
      proof?: string;
    };

    if (!ticketRes.ok || !ticketData.ok || !ticketData.signedUrl || !ticketData.path || !ticketData.proof) {
      throw new Error(
        ticketData.error || "Could not prepare receipt upload. Please try again.",
      );
    }

    // 2. Upload the receipt bytes directly to Supabase Storage (bypasses Vercel).
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const uploadForm = new FormData();
      uploadForm.append("cacheControl", "3600");
      uploadForm.append("", file, file.name);

      try {
        const putRes = await fetch(ticketData.signedUrl, {
          method: "PUT",
          body: uploadForm,
          headers: { "x-upsert": "false" },
        });
        if (putRes.ok) {
          return {
            path: ticketData.path,
            mime: file.type,
            proof: ticketData.proof,
          };
        }
        if (putRes.status >= 400 && putRes.status < 500) {
          throw new Error(
            "Receipt upload was rejected. Check the file type/size (max 5 MB) and try again.",
          );
        }
      } catch (err) {
        if (attempt === 2 || (err instanceof Error && err.message.includes("rejected"))) {
          throw err;
        }
      }
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }

    throw new Error("Receipt upload failed after multiple attempts. Please try again.");
  }

  function runSubmit() {
    if (submittingRef.current || isPending) return;

    const nextErrors: AllErrors = {
      ...validatePaymentStep({
        paymentMethod: paymentMethod as PaymentMethodId,
        transactionReference,
      }),
    };
    if (!paymentMethod) nextErrors.paymentMethod = "Choose CBE or Telebirr.";
    if (!receipt) {
      nextErrors.receipt =
        "Attach a clear photo or PDF of your payment receipt.";
    } else if (!isAllowedReceiptMime(receipt.type)) {
      nextErrors.receipt = "Upload a JPEG, PNG or WebP image, or a PDF file.";
    } else if (receipt.size > MAX_RECEIPT_BYTES) {
      nextErrors.receipt = "Receipt is too large. The maximum size is 5 MB.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setCanRetry(false);
      setFormError("Please fix the highlighted fields before submitting.");
      return;
    }

    submittingRef.current = true;
    setErrors({});
    setFormError(null);
    setCanRetry(false);
    setSubmitPhase("uploading");

    const fileToUpload = receipt!;

    startTransition(async () => {
      try {
        const uploaded = await uploadReceiptDirect(fileToUpload);
        setSubmitPhase("saving");

        const formData = new FormData();
        formData.set("fullName", fullName);
        formData.set("email", email);
        formData.set("phone", phone);
        formData.set("ticketSlug", selectedSlug);
        formData.set("quantity", String(quantity));
        for (const name of attendeeNames.slice(0, quantity)) {
          formData.append("attendeeNames", name);
        }
        formData.set("referrerName", referrerName);
        formData.set("referrerPhone", referrerPhone);
        formData.set("paymentMethod", paymentMethod);
        formData.set("transactionReference", transactionReference);
        formData.set("website", honeypotRef.current?.value ?? "");
        formData.set("receiptPath", uploaded.path);
        formData.set("receiptMime", uploaded.mime);
        formData.set("receiptProof", uploaded.proof);

        const result = await submitBooking(formData);
        if (result.ok) {
          toast.success("Reservation received — pending payment verification.");
          router.push(`/booking/${result.token}`);
          return;
        }

        submittingRef.current = false;
        setSubmitPhase("idle");
        const fieldErrors = (result.fieldErrors ?? {}) as AllErrors;
        setErrors(fieldErrors);
        setFormError(result.error);
        setCanRetry(Boolean(result.retryable));
        if (
          fieldErrors.fullName ||
          fieldErrors.email ||
          fieldErrors.phone ||
          fieldErrors.attendeeNames ||
          fieldErrors.attendeeName_0 ||
          fieldErrors.attendeeName_1 ||
          fieldErrors.referrerName ||
          fieldErrors.referrerPhone
        ) {
          setStep(2);
        } else if (fieldErrors.ticketSlug) {
          setStep(1);
        }
        scrollToWizard();
        toast.error(result.error);
      } catch (err) {
        submittingRef.current = false;
        setSubmitPhase("idle");
        const message =
          err instanceof Error && err.message
            ? err.message
            : "Something went wrong while submitting your reservation. Check your connection and try again.";
        setFormError(message);
        setCanRetry(true);
        toast.error(message);
      }
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runSubmit();
  }

  return (
    <section
      id="booking"
      aria-labelledby="booking-heading"
      className="scroll-mt-24 bg-background py-14 sm:py-16"
    >
      <div className="mx-auto w-full max-w-2xl px-4 sm:px-6">
        <div className="text-center">
          <h2
            id="booking-heading"
            className="text-3xl font-semibold tracking-tight text-heading"
          >
            Reserve your ticket
          </h2>
          <p className="mt-2 text-base leading-relaxed text-muted-foreground">
            Three quick steps. Your entrance cards are issued once our team
            verifies your payment.
          </p>
        </div>

        <div ref={cardRef} className="mt-8 scroll-mt-24">
          <Card className="rounded-3xl bg-card py-6 shadow-warm-lg ring-0 sm:py-8">
            <CardContent className="px-5 sm:px-8">
              {activeTypes.length === 0 || !salesEnabled ? (
                <div className="flex flex-col items-center gap-3 py-8 text-center">
                  <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-primary shadow-warm-sm">
                    <Ticket className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-xl font-semibold text-foreground">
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

                  {/* Step labels + Progress bar */}
                  <div className="space-y-3">
                    <ol
                      aria-label="Booking steps"
                      className="flex items-center justify-between gap-2"
                    >
                      {STEPS.map((item) => {
                        const state =
                          item.id < step
                            ? "done"
                            : item.id === step
                              ? "current"
                              : "upcoming";
                        return (
                          <li key={item.id} className="min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (item.id < step) goToStep(item.id);
                              }}
                              disabled={item.id >= step}
                              aria-current={
                                item.id === step ? "step" : undefined
                              }
                              className="flex items-center gap-2 text-left disabled:cursor-default"
                            >
                              <span
                                className={cn(
                                  "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                                  state === "current"
                                    ? "bg-primary text-primary-foreground shadow-warm-sm"
                                    : state === "done"
                                      ? "bg-primary/15 text-primary"
                                      : "bg-secondary text-muted-foreground",
                                )}
                              >
                                {state === "done" ? (
                                  <Check
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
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
                                  "truncate text-xs font-medium sm:text-sm",
                                  state === "current"
                                    ? "font-semibold text-foreground"
                                    : "text-muted-foreground",
                                )}
                                aria-hidden="true"
                              >
                                {item.title}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                    <Progress
                      value={(step / 3) * 100}
                      aria-label={`Step ${step} of 3`}
                      className="h-2 bg-secondary"
                    />
                  </div>

                  {/* Compact Selected Ticket Row */}
                  <div className="mt-5 flex items-center justify-between gap-2 rounded-full bg-secondary/75 px-4 py-2 text-xs shadow-warm-sm sm:text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                      <Ticket
                        className="size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-foreground">
                        Selected:{" "}
                        <span className="font-semibold text-heading">
                          {selectedType?.name ?? "None"}
                        </span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={scrollToTickets}
                      className="shrink-0 cursor-pointer font-semibold text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      · Change
                    </button>
                  </div>

                  {/* STEP 1: Attendees */}
                  {step === 1 && (
                    <div key="step-1" className="animate-fade-in mt-6">
                      <div className="flex items-baseline justify-between gap-4">
                        <h3 className="text-xl font-semibold text-foreground">
                          Number of attendees
                        </h3>
                        <span className="text-xs text-muted-foreground">
                          Step 1 of 3
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-muted-foreground">
                        Choose 1 or 2 people for your{" "}
                        {selectedType?.name ?? "selected"} reservation.
                      </p>

                      <div
                        role="radiogroup"
                        aria-label="Number of attendees"
                        className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2"
                      >
                        {[1, 2].map((count) => {
                          const active = quantity === count;
                          const unitPrice = selectedType?.priceEtb ?? 4500;
                          return (
                            <button
                              key={count}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => setQuantity(count as 1 | 2)}
                              className={cn(
                                "hover-lift flex cursor-pointer items-center justify-between gap-3 rounded-2xl px-5 py-4 text-left transition-all",
                                active
                                  ? "bg-primary text-primary-foreground shadow-warm"
                                  : "bg-secondary/65 text-foreground shadow-warm-sm hover:bg-secondary",
                              )}
                            >
                              <div>
                                <span className="block text-sm font-semibold">
                                  {count}{" "}
                                  {count === 1 ? "Attendee" : "Attendees"}
                                </span>
                                <span
                                  className={cn(
                                    "mt-0.5 block text-xs tabular-nums",
                                    active
                                      ? "text-primary-foreground/85"
                                      : "text-muted-foreground",
                                  )}
                                >
                                  {formatEtb(unitPrice * count)}
                                </span>
                              </div>
                              <span
                                className={cn(
                                  "flex size-6 shrink-0 items-center justify-center rounded-full",
                                  active
                                    ? "bg-primary-foreground text-primary"
                                    : "bg-card text-transparent",
                                )}
                                aria-hidden="true"
                              >
                                <Check className="size-3.5" />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <FieldError
                        id="ticketSlug-error"
                        message={errors.ticketSlug}
                      />

                      <CompactTotalBar
                        ticketName={selectedType?.name}
                        quantity={quantity}
                        totalEtb={totalEtb}
                        available={now === null || canBookSelected}
                      />

                      <div className="mt-5 flex justify-end">
                        <Button
                          type="button"
                          size="xl"
                          onClick={handleContinueFromTickets}
                          disabled={now === null || !canBookSelected}
                          className="w-full sm:w-auto"
                        >
                          Continue to details
                          <ArrowRight aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* STEP 2: Details */}
                  {step === 2 && (
                    <div key="step-2" className="animate-fade-in mt-6">
                      <div className="flex items-baseline justify-between gap-4">
                        <h3 className="text-xl font-semibold text-foreground">
                          Your details
                        </h3>
                        <span className="text-xs text-muted-foreground">
                          Step 2 of 3
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-muted-foreground">
                        We&apos;ll use these details to match your payment and
                        issue your entrance cards.
                      </p>

                      <div className="mt-5 grid gap-4">
                        <div>
                          <Label htmlFor="fullName">
                            Full name <span className="text-primary">*</span>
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
                            className="mt-1.5 bg-secondary/55"
                          />
                          <FieldError
                            id="fullName-error"
                            message={errors.fullName}
                          />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <Label htmlFor="phone">
                              Phone number{" "}
                              <span className="text-primary">*</span>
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
                              className="mt-1.5 bg-secondary/55"
                            />
                            <FieldError
                              id="phone-error"
                              message={errors.phone}
                            />
                          </div>

                          <div>
                            <Label htmlFor="email">
                              Email address{" "}
                              <span className="text-primary">*</span>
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
                              className="mt-1.5 bg-secondary/55"
                            />
                            <FieldError
                              id="email-error"
                              message={errors.email}
                            />
                          </div>
                        </div>

                        <div className="mt-1 space-y-3 rounded-2xl bg-secondary/45 p-4">
                          <div>
                            <p className="text-sm font-semibold text-foreground">
                              Attendee {quantity === 1 ? "name" : "names"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Each entrance card will display the
                              attendee&apos;s name.
                            </p>
                          </div>
                          <div className="grid gap-4 sm:grid-cols-2">
                            {Array.from({ length: quantity }).map((_, idx) => {
                              const errorKey = `attendeeName_${idx}` as
                                | "attendeeName_0"
                                | "attendeeName_1";
                              const inputId = `attendeeName-${idx}`;
                              return (
                                <div key={inputId}>
                                  <Label htmlFor={inputId}>
                                    Attendee {idx + 1} full name{" "}
                                    <span className="text-primary">*</span>
                                  </Label>
                                  <Input
                                    id={inputId}
                                    name={`attendeeName_${idx}`}
                                    placeholder={`e.g. ${idx === 0 ? "Selam Bekele" : "Dawit Tadesse"}`}
                                    value={attendeeNames[idx] ?? ""}
                                    onChange={(e) => {
                                      const value = e.target.value;
                                      setAttendeeNames((prev) => {
                                        const next: [string, string] = [
                                          prev[0],
                                          prev[1],
                                        ];
                                        next[idx] = value;
                                        return next;
                                      });
                                      clearError(errorKey);
                                      clearError("attendeeNames");
                                    }}
                                    aria-invalid={Boolean(errors[errorKey])}
                                    aria-describedby={
                                      errors[errorKey]
                                        ? `${inputId}-error`
                                        : undefined
                                    }
                                    className="mt-1.5 bg-card"
                                  />
                                  <FieldError
                                    id={`${inputId}-error`}
                                    message={errors[errorKey]}
                                  />
                                </div>
                              );
                            })}
                          </div>
                          <FieldError
                            id="attendeeNames-error"
                            message={errors.attendeeNames}
                          />
                        </div>

                        <div className="mt-1 space-y-3 rounded-2xl bg-secondary/45 p-4">
                          <div>
                            <p className="text-sm font-semibold text-foreground">
                              Referred by{" "}
                              <span className="text-xs font-normal text-muted-foreground">
                                (optional)
                              </span>
                            </p>
                            <p className="text-xs text-muted-foreground">
                              If someone invited or referred you, enter their
                              name and phone number.
                            </p>
                          </div>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                              <Label htmlFor="referrerName">
                                Referrer full name
                              </Label>
                              <Input
                                id="referrerName"
                                name="referrerName"
                                placeholder="e.g. Hanna Tesfaye"
                                value={referrerName}
                                onChange={(e) => {
                                  setReferrerName(e.target.value);
                                  clearError("referrerName");
                                }}
                                aria-invalid={Boolean(errors.referrerName)}
                                aria-describedby={
                                  errors.referrerName
                                    ? "referrerName-error"
                                    : undefined
                                }
                                className="mt-1.5 bg-card"
                              />
                              <FieldError
                                id="referrerName-error"
                                message={errors.referrerName}
                              />
                            </div>

                            <div>
                              <Label htmlFor="referrerPhone">
                                Referrer phone number
                              </Label>
                              <Input
                                id="referrerPhone"
                                name="referrerPhone"
                                type="tel"
                                inputMode="tel"
                                placeholder="09XX XXX XXX"
                                value={referrerPhone}
                                onChange={(e) => {
                                  setReferrerPhone(e.target.value);
                                  clearError("referrerPhone");
                                }}
                                aria-invalid={Boolean(errors.referrerPhone)}
                                aria-describedby={
                                  errors.referrerPhone
                                    ? "referrerPhone-error"
                                    : undefined
                                }
                                className="mt-1.5 bg-card"
                              />
                              <FieldError
                                id="referrerPhone-error"
                                message={errors.referrerPhone}
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                        <ShieldCheck
                          className="mt-0.5 size-4 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        Your details are used only to manage this reservation
                        and verify your payment.
                      </p>

                      <CompactTotalBar
                        ticketName={selectedType?.name}
                        quantity={quantity}
                        totalEtb={totalEtb}
                        available={now === null || canBookSelected}
                      />

                      <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                        <Button
                          type="button"
                          variant="outline"
                          size="xl"
                          onClick={handleBack}
                          className="w-full sm:w-auto"
                        >
                          <ArrowLeft aria-hidden="true" />
                          Back
                        </Button>
                        <Button
                          type="button"
                          size="xl"
                          onClick={handleContinueFromDetails}
                          className="w-full sm:w-auto"
                        >
                          Continue to payment
                          <ArrowRight aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* STEP 3: Payment */}
                  {step === 3 && (
                    <div key="step-3" className="animate-fade-in mt-6">
                      <div className="flex items-baseline justify-between gap-4">
                        <h3 className="text-xl font-semibold text-foreground">
                          Payment
                        </h3>
                        <span className="text-xs text-muted-foreground">
                          Step 3 of 3
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-muted-foreground">
                        Pay{" "}
                        <span className="font-semibold tabular-nums text-foreground">
                          {formatEtb(totalEtb)}
                        </span>{" "}
                        using one of the methods below, then upload your receipt.
                      </p>

                      {/* Two payment cards with copy buttons */}
                      <div className="mt-5">
                        <p className="text-sm font-medium text-foreground">
                          Select payment method
                        </p>
                        <RadioGroup
                          aria-label="Payment method"
                          value={paymentMethod}
                          onValueChange={(value) => {
                            setPaymentMethod(value as PaymentMethodId);
                            clearError("paymentMethod");
                          }}
                          className="mt-2.5 grid gap-3 sm:grid-cols-2"
                        >
                          {(Object.keys(payments) as PaymentMethodId[]).map(
                            (id) => {
                              const method = payments[id];
                              const Icon =
                                id === "cbe" ? Landmark : Smartphone;
                              const selected = paymentMethod === id;
                              const inputId = `payment-option-${id}`;

                              return (
                                <div
                                  key={id}
                                  className={cn(
                                    "hover-lift flex flex-col justify-between gap-3 rounded-2xl p-4 shadow-warm-sm transition-all",
                                    selected
                                      ? "bg-secondary ring-2 ring-primary"
                                      : "bg-secondary/55 hover:bg-secondary/80",
                                  )}
                                >
                                  <Label
                                    htmlFor={inputId}
                                    className="flex cursor-pointer items-center gap-3 font-normal"
                                  >
                                    <RadioGroupItem id={inputId} value={id} />
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-primary shadow-warm-sm">
                                      <Icon
                                        className="size-4"
                                        aria-hidden="true"
                                      />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                      <span className="block text-sm font-semibold text-foreground">
                                        {method.shortLabel}
                                      </span>
                                      <span className="mt-0.5 block text-xs text-muted-foreground">
                                        {method.label}
                                      </span>
                                    </span>
                                  </Label>

                                  <div className="flex items-center justify-between gap-2 rounded-xl bg-card px-3 py-2 shadow-warm-sm">
                                    <span className="text-sm font-semibold tabular-nums text-foreground">
                                      {method.accountNumber}
                                    </span>
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      size="xs"
                                      onClick={() =>
                                        copyText(
                                          method.accountNumber,
                                          method.shortLabel,
                                        )
                                      }
                                    >
                                      <Copy aria-hidden="true" />
                                      Copy
                                    </Button>
                                  </div>
                                </div>
                              );
                            },
                          )}
                        </RadioGroup>
                        <FieldError
                          id="paymentMethod-error"
                          message={errors.paymentMethod}
                        />
                      </div>

                      {/* Instructions & optional QR for the selected method */}
                      {activePayment && (
                        <div className="mt-5 rounded-2xl bg-secondary/65 p-5 shadow-warm-sm">
                          <div
                            className={cn(
                              "grid gap-6",
                              activePayment.qrUrl &&
                                "sm:grid-cols-[minmax(0,1fr)_auto]",
                            )}
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-heading">
                                Total to pay: {formatEtb(totalEtb)}
                              </p>
                              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                                {activePayment.instructions}
                              </p>
                              {activePayment.accountName && (
                                <p className="mt-2 text-xs text-muted-foreground">
                                  Account name:{" "}
                                  <span className="font-medium text-foreground">
                                    {activePayment.accountName}
                                  </span>
                                </p>
                              )}
                            </div>

                            {activePayment.qrUrl && (
                              <div className="mx-auto w-full max-w-[160px] sm:mx-0 sm:w-[148px]">
                                <div className="overflow-hidden rounded-2xl bg-card p-2 shadow-warm-sm">
                                  <img
                                    src={activePayment.qrUrl}
                                    alt={`${activePayment.shortLabel} payment QR code`}
                                    width={640}
                                    height={640}
                                    className="aspect-square w-full object-contain"
                                  />
                                </div>
                                <p className="mt-2 text-center text-xs text-muted-foreground">
                                  Scan with {activePayment.shortLabel}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Transaction reference + receipt */}
                      <div className="mt-5 grid gap-4">
                        <div>
                          <Label htmlFor="transactionReference">
                            Transaction reference{" "}
                            <span className="text-primary">*</span>
                          </Label>
                          <Input
                            id="transactionReference"
                            name="transactionReference"
                            autoComplete="off"
                            spellCheck={false}
                            placeholder="e.g. FT2701030012AB or TB123456789"
                            value={transactionReference}
                            onChange={(e) => {
                              setTransactionReference(e.target.value);
                              clearError("transactionReference");
                            }}
                            maxLength={80}
                            aria-invalid={Boolean(
                              errors.transactionReference,
                            )}
                            aria-describedby={
                              errors.transactionReference
                                ? "transactionReference-error"
                                : "transactionReference-hint"
                            }
                            className="mt-1.5 bg-secondary/55"
                          />
                          <p
                            id="transactionReference-hint"
                            className="mt-1.5 text-xs text-muted-foreground"
                          >
                            Find this on your CBE or Telebirr confirmation
                            message or receipt.
                          </p>
                          <FieldError
                            id="transactionReference-error"
                            message={errors.transactionReference}
                          />
                        </div>

                        <div>
                          <Label htmlFor="receipt">
                            Payment receipt{" "}
                            <span className="text-primary">*</span>
                          </Label>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            JPEG, PNG, WebP or PDF · up to 5 MB. A screenshot is
                            fine as long as the amount and reference are
                            readable.
                          </p>
                          <div
                            className={cn(
                              "mt-2 rounded-2xl p-3.5 shadow-warm-sm transition-colors",
                              errors.receipt
                                ? "bg-destructive/10 ring-2 ring-destructive/50"
                                : "bg-secondary/55",
                            )}
                          >
                            <Input
                              ref={fileInputRef}
                              id="receipt"
                              name="receipt"
                              type="file"
                              accept={RECEIPT_ACCEPT_ATTR}
                              onChange={(e) =>
                                handleReceiptChange(
                                  e.target.files?.[0] ?? null,
                                )
                              }
                              aria-invalid={Boolean(errors.receipt)}
                              aria-describedby={
                                errors.receipt ? "receipt-error" : undefined
                              }
                              className="h-auto cursor-pointer rounded-xl bg-transparent p-0 text-sm text-muted-foreground shadow-none file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-card file:px-4 file:py-1.5 file:text-xs file:font-medium file:text-foreground file:shadow-warm-sm focus-visible:ring-0"
                            />
                            {receipt && (
                              <div className="mt-3 flex items-center gap-3 rounded-2xl bg-card p-2.5 shadow-warm-sm">
                                {previewUrl ? (
                                  <img
                                    src={previewUrl}
                                    alt="Selected payment receipt preview"
                                    className="size-11 shrink-0 rounded-xl object-cover"
                                  />
                                ) : (
                                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                                    <ReceiptText
                                      className="size-5"
                                      aria-hidden="true"
                                    />
                                  </span>
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium text-foreground">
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
                          <FieldError
                            id="receipt-error"
                            message={errors.receipt}
                          />
                        </div>
                      </div>

                      {formError && (
                        <div
                          role="alert"
                          className="mt-4 flex flex-col gap-2 rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive shadow-warm-sm sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-start gap-2">
                            <AlertCircle
                              className="mt-0.5 size-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{formError}</span>
                          </div>
                          {canRetry && !isPending && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={runSubmit}
                              className="shrink-0 border-destructive/30 bg-card text-destructive hover:bg-destructive/10"
                            >
                              Try again
                            </Button>
                          )}
                        </div>
                      )}

                      <CompactTotalBar
                        ticketName={selectedType?.name}
                        quantity={quantity}
                        totalEtb={totalEtb}
                        available={now === null || canBookSelected}
                      />

                      <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <Button
                          type="button"
                          variant="outline"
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
                          size="xl"
                          disabled={isPending}
                          className="w-full sm:w-auto"
                        >
                          {isPending ? (
                            <>
                              <Loader2
                                className="animate-spin"
                                aria-hidden="true"
                              />
                              {submitPhase === "uploading"
                                ? "Uploading receipt…"
                                : "Submitting…"}
                            </>
                          ) : (
                            <>
                              <Lock aria-hidden="true" />
                              Submit for verification
                            </>
                          )}
                        </Button>
                      </div>

                      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                        <CheckCircle2
                          className="mt-0.5 size-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        Your payment stays pending until verified. Save the
                        booking link you receive next to track approval and
                        download your QR tickets.
                      </p>
                    </div>
                  )}
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
