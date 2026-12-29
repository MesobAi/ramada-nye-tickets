"use client";

import { useEffect, useRef, useState } from "react";
import { BrowserQRCodeReader } from "@zxing/browser";
import { Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export function QrScanner({
  onScan,
}: {
  onScan: (value: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const lastScannedRef = useRef<{ value: string; at: number }>({
    value: "",
    at: 0,
  });
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, []);

  async function start() {
    setError(null);
    if (!videoRef.current) return;
    try {
      const reader = new BrowserQRCodeReader();
      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result) => {
          if (!result) return;
          const text = result.getText().trim();
          const now = Date.now();
          if (
            text === lastScannedRef.current.value &&
            now - lastScannedRef.current.at < 3000
          ) {
            return;
          }
          lastScannedRef.current = { value: text, at: now };
          onScan(text);
        },
      );
      controlsRef.current = controls;
      setActive(true);
    } catch (err) {
      console.error("QrScanner error:", err);
      setError(
        "Camera access is unavailable or denied. Use manual ticket code entry below.",
      );
      setActive(false);
    }
  }

  function stop() {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setActive(false);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {!active ? (
          <Button type="button" variant="outline" onClick={start}>
            <Camera aria-hidden="true" />
            Start camera scanner
          </Button>
        ) : (
          <Button type="button" variant="outline" onClick={stop}>
            <CameraOff aria-hidden="true" />
            Stop camera
          </Button>
        )}
      </div>

      {error && (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}

      <video
        ref={videoRef}
        className={
          active
            ? "aspect-video w-full max-w-md rounded-2xl bg-muted object-cover shadow-warm"
            : "hidden"
        }
        muted
        playsInline
      />
    </div>
  );
}
