import { PAYMENT_DEFAULTS, type PaymentMethodId } from "./event";

export type PaymentMethodConfig = {
  id: PaymentMethodId;
  label: string;
  shortLabel: string;
  accountName: string;
  accountNumber: string;
  instructions: string;
  qrUrl: string | null;
};

export type PaymentConfig = {
  cbe: PaymentMethodConfig;
  telebirr: PaymentMethodConfig;
};

export const DEFAULT_PAYMENT_CONFIG: PaymentConfig = {
  cbe: {
    id: "cbe",
    label: PAYMENT_DEFAULTS.cbe.label,
    shortLabel: PAYMENT_DEFAULTS.cbe.shortLabel,
    accountName: PAYMENT_DEFAULTS.cbe.accountName,
    accountNumber: PAYMENT_DEFAULTS.cbe.accountNumber,
    instructions: PAYMENT_DEFAULTS.cbe.instructions,
    qrUrl: null,
  },
  telebirr: {
    id: "telebirr",
    label: PAYMENT_DEFAULTS.telebirr.label,
    shortLabel: PAYMENT_DEFAULTS.telebirr.shortLabel,
    accountName: PAYMENT_DEFAULTS.telebirr.accountName,
    accountNumber: PAYMENT_DEFAULTS.telebirr.accountNumber,
    instructions: PAYMENT_DEFAULTS.telebirr.instructions,
    qrUrl: null,
  },
};
