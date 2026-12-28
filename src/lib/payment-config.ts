import { PLACEHOLDER_ASSETS } from "./assets";
import { PAYMENT_DEFAULTS, type PaymentMethodId } from "./event";

export type PaymentMethodConfig = {
  id: PaymentMethodId;
  label: string;
  shortLabel: string;
  accountName: string;
  accountNumber: string;
  instructions: string;
  qrUrl: string;
};

export type PaymentConfig = {
  cbe: PaymentMethodConfig;
  telebirr: PaymentMethodConfig;
};

/**
 * Fallback payment instructions. When Supabase is configured these are
 * replaced by the admin-managed values in event_settings (QR URLs come from
 * the EdgeStore public image bucket; placeholders are shown until uploaded).
 */
export const DEFAULT_PAYMENT_CONFIG: PaymentConfig = {
  cbe: {
    id: "cbe",
    label: PAYMENT_DEFAULTS.cbe.label,
    shortLabel: PAYMENT_DEFAULTS.cbe.shortLabel,
    accountName: PAYMENT_DEFAULTS.cbe.accountName,
    accountNumber: PAYMENT_DEFAULTS.cbe.accountNumber,
    instructions: PAYMENT_DEFAULTS.cbe.instructions,
    qrUrl: PLACEHOLDER_ASSETS.cbeQr,
  },
  telebirr: {
    id: "telebirr",
    label: PAYMENT_DEFAULTS.telebirr.label,
    shortLabel: PAYMENT_DEFAULTS.telebirr.shortLabel,
    accountName: PAYMENT_DEFAULTS.telebirr.accountName,
    accountNumber: PAYMENT_DEFAULTS.telebirr.accountNumber,
    instructions: PAYMENT_DEFAULTS.telebirr.instructions,
    qrUrl: PLACEHOLDER_ASSETS.telebirrQr,
  },
};
