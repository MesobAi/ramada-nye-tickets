import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import {
  EVENT_DEFAULTS,
  EVENT_STARTS_AT,
  formatEventLongDate,
  formatEventTime,
} from "@/lib/event";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${EVENT_DEFAULTS.name} · ${EVENT_DEFAULTS.venue}`,
    template: "%s · Ramada NYE 2026",
  },
  description: `Ring in the New Year at ${EVENT_DEFAULTS.venue}. Food, drinks and DJ from ${formatEventTime(EVENT_STARTS_AT)} until midnight on ${formatEventLongDate(EVENT_STARTS_AT)}. Reserve your ticket with ${EVENT_DEFAULTS.organizer}.`,
  applicationName: "Ramada NYE 2026",
};

export const viewport: Viewport = {
  themeColor: "#E7C873",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
