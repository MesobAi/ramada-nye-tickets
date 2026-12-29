"use client";

import { useState } from "react";
import Image from "next/image";
import { Expand } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

export function MenuSection() {
  const [open, setOpen] = useState(false);

  return (
    <section
      id="menu"
      aria-labelledby="menu-heading"
      className="scroll-mt-24 bg-background py-14 sm:py-16"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl text-left">
          <h2
            id="menu-heading"
            className="text-3xl font-semibold tracking-tight text-heading"
          >
            Menu
          </h2>
          <p className="mt-2 text-base leading-relaxed text-muted-foreground">
            Tap the menu to enlarge.
          </p>
        </div>

        <Card className="mt-8 overflow-hidden rounded-xl bg-card p-3 ring-0 sm:p-4">
          <CardContent className="p-0">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="group relative block w-full cursor-zoom-in overflow-hidden rounded-lg text-left focus-visible:outline-2 focus-visible:outline-ring"
              aria-label="Enlarge event menu"
            >
              <Image
                src="/menu.jpg"
                alt="New Year's Eve Celebration menu at Ramada Hotel"
                width={1200}
                height={1600}
                sizes="(max-width: 768px) 100vw, 1100px"
                className="h-auto max-h-[540px] w-full rounded-lg object-contain transition-transform duration-300 group-hover:scale-[1.01]"
              />
              <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground shadow">
                <Expand className="size-3.5" aria-hidden="true" />
                Tap to enlarge
              </span>
            </button>
          </CardContent>
        </Card>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl bg-card p-3 sm:p-4">
          <DialogTitle className="sr-only">
            New Year&apos;s Eve Celebration Menu
          </DialogTitle>
          <Image
            src="/menu.jpg"
            alt="New Year's Eve Celebration menu at Ramada Hotel"
            width={1200}
            height={1600}
            sizes="(max-width: 1024px) 95vw, 896px"
            className="max-h-[85vh] w-full rounded-lg object-contain"
          />
        </DialogContent>
      </Dialog>
    </section>
  );
}
