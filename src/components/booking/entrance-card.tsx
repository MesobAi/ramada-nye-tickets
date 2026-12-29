"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Calendar, Clock3, Download, MapPin, Share2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatDateTimeEt } from "@/lib/event";

export type EntranceCardData = {
  id: string;
  reservationNumber: number | null;
  attendeeName: string;
  attendeeIndex: number;
  ticketCode: string;
  ticketTypeName: string;
  status: "valid" | "checked_in" | "void";
  checkedInAt: string | null;
  qrDataUrl: string;
  eventName: string;
  dateLabel: string;
  timeLabel: string;
  venue: string;
  logoUrl: string;
};

function getStatusMeta(status: EntranceCardData["status"]) {
  switch (status) {
    case "checked_in":
      return { label: "Checked in", variant: "secondary" as const };
    case "void":
      return { label: "Void", variant: "destructive" as const };
    default:
      return { label: "Valid", variant: "default" as const };
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = text.split(/\s+/);
  let line = "";
  let currentY = y;
  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = word;
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

async function renderCardPngBlob(card: EntranceCardData): Promise<Blob> {
  const width = 900;
  const height = 1180;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  // Outer light gold frame (#E7C873) + cream card (#FBF0D5)
  ctx.fillStyle = "#E7C873";
  ctx.fillRect(0, 0, width, height);

  const pad = 32;
  ctx.fillStyle = "#FBF0D5";
  ctx.strokeStyle = "#7A0E1E";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(pad, pad, width - pad * 2, height - pad * 2, 24);
  ctx.fill();
  ctx.stroke();

  const innerX = 76;
  const innerWidth = width - innerX * 2;
  let y = 84;

  // Header: Logo (unchanged) + Reservation Number
  try {
    const logo = await loadImage(card.logoUrl);
    const maxH = 72;
    const scale = Math.min(1, maxH / logo.height, 260 / logo.width);
    const drawW = logo.width * scale;
    const drawH = logo.height * scale;
    ctx.drawImage(logo, innerX, y, drawW, drawH);
  } catch {
    // Logo optional if failed to load
  }

  const numberLabel =
    card.reservationNumber !== null ? `#${card.reservationNumber}` : `#${card.attendeeIndex}`;
  ctx.fillStyle = "#7A0E1E";
  ctx.font = "700 44px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(numberLabel, width - innerX, y + 48);
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#4A321F";
  ctx.fillText("RESERVATION NO.", width - innerX, y + 14);
  ctx.textAlign = "left";

  y += 108;

  // Divider
  ctx.strokeStyle = "#C4A24E";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(width - innerX, y);
  ctx.stroke();
  y += 42;

  // Event Title & Ticket Type
  ctx.fillStyle = "#7A0E1E";
  ctx.font = "700 36px system-ui, -apple-system, sans-serif";
  y = wrapText(ctx, card.eventName, innerX, y, innerWidth, 44);
  ctx.fillStyle = "#4A321F";
  ctx.font = "600 20px system-ui, -apple-system, sans-serif";
  ctx.fillText(card.ticketTypeName.toUpperCase(), innerX, y + 6);
  y += 38;

  // Attendee Name
  ctx.fillStyle = "#4A321F";
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("ATTENDEE", innerX, y);
  y += 34;
  ctx.fillStyle = "#1F1208";
  ctx.font = "700 34px system-ui, -apple-system, sans-serif";
  y = wrapText(ctx, card.attendeeName, innerX, y, innerWidth, 42);
  y += 22;

  // Date, Time, Venue
  ctx.font = "500 24px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#1F1208";
  ctx.fillText(`Date: ${card.dateLabel}`, innerX, y);
  y += 36;
  ctx.fillText(`Time: ${card.timeLabel}`, innerX, y);
  y += 36;
  y = wrapText(ctx, `Venue: ${card.venue}`, innerX, y, innerWidth, 34);
  y += 28;

  // QR Code centered
  const qrImg = await loadImage(card.qrDataUrl);
  const qrSize = 380;
  const qrX = (width - qrSize) / 2;
  ctx.strokeStyle = "#B88E34";
  ctx.lineWidth = 3;
  ctx.strokeRect(qrX - 12, y - 12, qrSize + 24, qrSize + 24);
  ctx.drawImage(qrImg, qrX, y, qrSize, qrSize);
  y += qrSize + 44;

  // Footer note
  ctx.fillStyle = "#4A321F";
  ctx.font = "500 20px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Present this QR code once at the entrance", width / 2, y);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to export PNG"));
    }, "image/png");
  });
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function EntranceCard({ card }: { card: EntranceCardData }) {
  const [busy, setBusy] = useState(false);
  const statusMeta = getStatusMeta(card.status);
  const numberDisplay =
    card.reservationNumber !== null
      ? `#${card.reservationNumber}`
      : `#${card.attendeeIndex}`;
  const filename = `ramada-nye-card-${card.reservationNumber ?? card.attendeeIndex}.png`;

  async function handleDownload() {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await renderCardPngBlob(card);
      triggerDownload(blob, filename);
      toast.success(`Downloaded entrance card ${numberDisplay}`);
    } catch {
      toast.error("Could not generate PNG. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await renderCardPngBlob(card);
      const file = new File([blob], filename, { type: "image/png" });
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: `${card.eventName} — Card ${numberDisplay}`,
          text: `Entrance card ${numberDisplay} for ${card.attendeeName}`,
        });
      } else {
        triggerDownload(blob, filename);
        toast.success(`Sharing unavailable — downloaded ${filename}`);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        // User cancelled share sheet
      } else {
        toast.error("Could not share entrance card.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="break-inside-avoid rounded-xl bg-card py-5 ring-0">
      <CardHeader className="gap-3 px-5">
        <div className="flex items-center justify-between gap-3">
          <img
            src={card.logoUrl}
            alt="Ramada Hotel"
            className="h-9 w-auto object-contain"
          />
          <div className="flex items-center gap-2">
            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            <span className="text-lg font-bold tabular-nums text-heading">
              {numberDisplay}
            </span>
          </div>
        </div>
        <Separator />
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Attendee
          </p>
          <CardTitle className="mt-0.5 text-xl font-semibold text-heading">
            {card.attendeeName}
          </CardTitle>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 px-5">
        <div className="space-y-1.5 text-sm text-foreground">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-heading">{card.eventName}</p>
            <Badge variant="secondary">{card.ticketTypeName}</Badge>
          </div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Calendar className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>{card.dateLabel}</span>
          </p>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock3 className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>{card.timeLabel}</span>
          </p>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>{card.venue}</span>
          </p>
        </div>

        <div className="flex flex-col items-center gap-2">
          <div className="overflow-hidden rounded-lg border border-border bg-card p-2">
            <img
              src={card.qrDataUrl}
              alt={`Entrance QR code for ${card.attendeeName}, card ${numberDisplay}`}
              width={220}
              height={220}
              className="size-48 object-contain"
            />
          </div>
          {card.checkedInAt && (
            <p className="text-xs text-muted-foreground">
              Checked in {formatDateTimeEt(card.checkedInAt)}
            </p>
          )}
        </div>
      </CardContent>

      <CardFooter className="grid grid-cols-2 gap-2 border-t border-border bg-transparent px-5 pt-4">
        <Button
          type="button"
          variant="default"
          size="sm"
          disabled={busy}
          onClick={handleDownload}
          className="w-full"
        >
          <Download aria-hidden="true" />
          Download PNG
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={handleShare}
          className="w-full"
        >
          <Share2 aria-hidden="true" />
          Share
        </Button>
      </CardFooter>
    </Card>
  );
}
