"use client";

import { useSyncExternalStore } from "react";

/**
 * A hydration-safe ticking clock. Returns null while server-rendered (so the
 * markup never mismatches) and the current timestamp rounded down to `tickMs`
 * on the client.
 */
function createClock(tickMs: number) {
  const pollMs = tickMs <= 1000 ? 1000 : 30_000;

  const subscribe = (onStoreChange: () => void) => {
    const id = window.setInterval(onStoreChange, pollMs);
    return () => window.clearInterval(id);
  };

  const getSnapshot = () => Math.floor(Date.now() / tickMs) * tickMs;
  const getServerSnapshot = () => null;

  return function useClock(): number | null {
    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  };
}

/** Updates every second — for countdowns. */
export const useSecondClock = createClock(1000);

/** Updates every 30 seconds — for ticket registration windows. */
export const useHalfMinuteClock = createClock(30_000);
