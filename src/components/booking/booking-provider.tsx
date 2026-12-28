"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type BookingTierContextValue = {
  selectedSlug: string;
  selectTier: (slug: string) => void;
};

const BookingTierContext = createContext<BookingTierContextValue | null>(null);

export function BookingTierProvider({
  initialSlug,
  children,
}: {
  initialSlug: string;
  children: ReactNode;
}) {
  const [selectedSlug, setSelectedSlug] = useState(initialSlug);

  const selectTier = useCallback((slug: string) => {
    setSelectedSlug(slug);
    window.requestAnimationFrame(() => {
      document
        .getElementById("booking")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    window.history.replaceState(null, "", "#booking");
  }, []);

  const value = useMemo(
    () => ({ selectedSlug, selectTier }),
    [selectedSlug, selectTier],
  );

  return (
    <BookingTierContext.Provider value={value}>
      {children}
    </BookingTierContext.Provider>
  );
}

export function useBookingTier(): BookingTierContextValue {
  const context = useContext(BookingTierContext);
  if (!context) {
    throw new Error("useBookingTier must be used within BookingTierProvider");
  }
  return context;
}
