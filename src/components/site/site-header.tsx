"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { PLACEHOLDER_ASSETS } from "@/lib/assets";

const NAV_LINKS = [
  { href: "#details", label: "The Evening" },
  { href: "#tickets", label: "Tickets" },
  { href: "#how-it-works", label: "How It Works" },
] as const;

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
        scrolled
          ? "border-b border-gold/15 bg-[#070709]/85 backdrop-blur-xl"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-3 rounded-lg"
          aria-label="Ramada Hotel New Year's Eve Celebration — home"
        >
          <img
            src={PLACEHOLDER_ASSETS.logo}
            alt="Ramada Hotel, Addis Ababa"
            width={392}
            height={96}
            className="h-10 w-auto sm:h-11"
          />
        </Link>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-9">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="text-[0.78rem] font-medium tracking-[0.18em] text-foreground/75 uppercase transition-colors hover:text-gold"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <Button
            asChild
            variant="gold"
            size="lg"
            className="hidden rounded-full px-6 text-[0.78rem] font-semibold tracking-[0.14em] uppercase sm:inline-flex"
          >
            <a href="#booking">
              Reserve Tickets
              <Ticket aria-hidden="true" />
            </a>
          </Button>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="outlineGold"
                size="icon-lg"
                className="rounded-full lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-[86vw] max-w-sm border-gold/15 bg-[#0b0b0e] p-7"
            >
              <SheetHeader className="p-0 text-left">
                <SheetTitle className="font-display text-3xl font-medium text-champagne">
                  New Year&apos;s Eve{" "}
                  <span className="text-gold-gradient italic">Celebration</span>
                </SheetTitle>
                <SheetDescription className="text-sm text-muted-foreground">
                  Ramada Hotel, Addis Ababa · 31 December 2026
                </SheetDescription>
              </SheetHeader>

              <nav aria-label="Mobile" className="mt-4">
                <ul className="flex flex-col">
                  {NAV_LINKS.map((link) => (
                    <li key={link.href} className="border-b border-gold/10">
                      <SheetClose asChild>
                        <a
                          href={link.href}
                          className="flex items-center justify-between py-4 font-display text-2xl text-foreground/90 transition-colors hover:text-gold"
                        >
                          {link.label}
                          <span aria-hidden="true" className="text-gold/60">
                            →
                          </span>
                        </a>
                      </SheetClose>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="mt-auto space-y-4 pt-6">
                <SheetClose asChild>
                  <Button
                    asChild
                    variant="gold"
                    size="xl"
                    className="w-full"
                  >
                    <a href="#booking">
                      Reserve Tickets
                      <Ticket aria-hidden="true" />
                    </a>
                  </Button>
                </SheetClose>
                <p className="text-center text-xs leading-relaxed text-muted-foreground">
                  Food, drinks &amp; DJ · 6:00 PM until midnight
                </p>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
