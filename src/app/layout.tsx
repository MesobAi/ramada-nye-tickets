import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "New Year's Eve Celebration · Ramada Hotel, Addis Ababa",
    template: "%s · Ramada NYE 2026",
  },
  description:
    "Ring in the New Year at Ramada Hotel, Addis Ababa. Food, drinks and DJ from 6:00 PM until midnight on December 31, 2026. Reserve your ticket with Talent Bridge Ethiopia.",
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
