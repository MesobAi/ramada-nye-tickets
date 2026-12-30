import { z } from "zod";
import { MAX_TICKETS_PER_BOOKING } from "./tickets";
import type { PaymentMethodId } from "./event";

export const PAYMENT_METHODS: [PaymentMethodId, ...PaymentMethodId[]] = [
  "cbe",
  "telebirr",
];

export const attendeeNameSchema = z
  .string()
  .trim()
  .min(2, "Please enter the attendee's full name.")
  .max(100, "Attendee name is too long.");

const baseBookingFieldsSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Please enter the full name for the reservation.")
    .max(100, "Name is too long."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Email address is required.")
    .max(254, "Email address is too long.")
    .pipe(z.email("Enter a valid email address.")),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number.")
    .max(20, "Phone number is too long.")
    .regex(/^\+?[0-9][0-9\s\-()]*$/, "Use digits only (e.g. 0912 345 678 or +251 912 345 678).")
    .refine((value) => {
      const digits = value.replace(/\D/g, "");
      return digits.length >= 9 && digits.length <= 15;
    }, "Enter a valid phone number."),
  ticketSlug: z
    .string()
    .trim()
    .min(1, "Choose a ticket category.")
    .max(40, "Invalid ticket category."),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number.")
    .min(1, "Choose 1 or 2 attendees.")
    .max(MAX_TICKETS_PER_BOOKING, `A single reservation can include at most ${MAX_TICKETS_PER_BOOKING} attendees.`),
  attendeeNames: z
    .array(attendeeNameSchema)
    .min(1, "Enter each attendee's name.")
    .max(MAX_TICKETS_PER_BOOKING, `At most ${MAX_TICKETS_PER_BOOKING} attendees per booking.`),
  referrerName: z
    .string()
    .trim()
    .max(100, "Referrer name is too long.")
    .refine(
      (value) => value === "" || value.length >= 2,
      "Enter the referrer's full name (at least 2 characters).",
    )
    .optional()
    .default(""),
  referrerPhone: z
    .string()
    .trim()
    .max(20, "Referrer phone number is too long.")
    .refine(
      (value) => value === "" || /^\+?[0-9][0-9\s\-()]*$/.test(value),
      "Use digits only (e.g. 0912 345 678 or +251 912 345 678).",
    )
    .refine((value) => {
      if (value === "") return true;
      const digits = value.replace(/\D/g, "");
      return digits.length >= 9 && digits.length <= 15;
    }, "Enter a valid phone number.")
    .optional()
    .default(""),
  paymentMethod: z.enum(PAYMENT_METHODS, {
    error: "Choose CBE or Telebirr.",
  }),
  transactionReference: z
    .string()
    .trim()
    .min(4, "Enter the transaction reference shown on your payment receipt.")
    .max(80, "Transaction reference is too long.")
    .regex(/^[A-Za-z0-9][A-Za-z0-9\-_/.#\s]*$/, "Transaction reference contains invalid characters."),
});

export const bookingFieldsSchema = baseBookingFieldsSchema.superRefine((data, ctx) => {
  if (data.attendeeNames.length !== data.quantity) {
    ctx.addIssue({
      code: "custom",
      path: ["attendeeNames"],
      message: "Provide a full name for each attendee.",
    });
  }
});

export type BookingFields = z.infer<typeof bookingFieldsSchema>;

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export function flattenFieldErrors<T>(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): FieldErrors<T> {
  const errors: FieldErrors<T> = {};
  for (const issue of issues) {
    const key =
      issue.path[0] === "attendeeNames" && typeof issue.path[1] === "number"
        ? `attendeeName_${issue.path[1]}`
        : issue.path[0];
    if (typeof key === "string" && !(key in errors)) {
      errors[key as keyof T] = issue.message;
    }
  }
  return errors;
}

/** Client-side convenience validation. The server always re-validates. */
export function validateBookingFields(
  fields: Partial<BookingFields>,
): FieldErrors<BookingFields> {
  const parsed = bookingFieldsSchema.safeParse(fields);
  if (parsed.success) return {};
  return flattenFieldErrors<BookingFields>(parsed.error.issues);
}

/** Step 2: customer details + attendee names + optional referral person. */
export function validateCustomerDetails(
  fields: Pick<BookingFields, "fullName" | "email" | "phone" | "attendeeNames"> &
    Partial<Pick<BookingFields, "referrerName" | "referrerPhone">>,
): Record<string, string | undefined> {
  const schema = baseBookingFieldsSchema.pick({
    fullName: true,
    email: true,
    phone: true,
    attendeeNames: true,
    referrerName: true,
    referrerPhone: true,
  });
  const parsed = schema.safeParse(fields);
  if (parsed.success) return {};
  return flattenFieldErrors<Record<string, string>>(parsed.error.issues);
}

/** Step 3: payment method + transaction reference (receipt checked separately). */
export function validatePaymentStep(
  fields: Pick<BookingFields, "paymentMethod" | "transactionReference">,
): FieldErrors<BookingFields> {
  const schema = baseBookingFieldsSchema.pick({
    paymentMethod: true,
    transactionReference: true,
  });
  const parsed = schema.safeParse(fields);
  if (parsed.success) return {};
  return flattenFieldErrors<BookingFields>(parsed.error.issues);
}
