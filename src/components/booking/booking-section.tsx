"use client";

import type { ReactNode } from "react";
import type { PaymentConfig } from "@/lib/payment-config";
import type { PublicTicketType } from "@/lib/tickets";
import { BookingTierProvider } from "./booking-provider";
import { BookingWizard } from "./booking-wizard";

/**
 * Wraps the pricing grid, how-it-works and the booking wizard in one provider
 * so a category picked in the pricing cards is preselected in the wizard.
 */
export function BookingExperience({
  initialSlug = "early",
  ticketTypes,
  payments,
  salesEnabled = true,
  children,
}: {
  initialSlug?: string;
  ticketTypes: PublicTicketType[];
  payments?: PaymentConfig;
  salesEnabled?: boolean;
  children: ReactNode;
}) {
  return (
    <BookingTierProvider initialSlug={initialSlug}>
      {children}
      <BookingWizard
        ticketTypes={ticketTypes}
        payments={payments}
        salesEnabled={salesEnabled}
      />
    </BookingTierProvider>
  );
}
