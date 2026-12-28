import { z } from "zod";
import { MAX_TICKETS_PER_BOOKING } from "./tickets";
import type { PaymentMethodId } from "./event";

export const PAYMENT_METHODS: [PaymentMethodId, ...PaymentMethodId[]] = [
  "cbe",
  "telebirr",
];

export const bookingFieldsSchema = z.object({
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
    .min(1, "Choose at least one ticket.")
    .max(MAX_TICKETS_PER_BOOKING, `A single reservation can include at most ${MAX_TICKETS_PER_BOOKING} tickets.`),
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

export type BookingFields = z.infer<typeof bookingFieldsSchema>;

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export function flattenFieldErrors<T>(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): FieldErrors<T> {
  const errors: FieldErrors<T> = {};
  for (const issue of issues) {
    const key = issue.path[0];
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

/** Step 2: customer details. */
export function validateCustomerDetails(
  fields: Pick<BookingFields, "fullName" | "email" | "phone">,
): FieldErrors<BookingFields> {
  const schema = bookingFieldsSchema.pick({
    fullName: true,
    email: true,
    phone: true,
  });
  const parsed = schema.safeParse(fields);
  if (parsed.success) return {};
  return flattenFieldErrors<BookingFields>(parsed.error.issues);
}

/** Step 3: payment method + transaction reference (receipt checked separately). */
export function validatePaymentStep(
  fields: Pick<BookingFields, "paymentMethod" | "transactionReference">,
): FieldErrors<BookingFields> {
  const schema = bookingFieldsSchema.pick({
    paymentMethod: true,
    transactionReference: true,
  });
  const parsed = schema.safeParse(fields);
  if (parsed.success) return {};
  return flattenFieldErrors<BookingFields>(parsed.error.issues);
}
