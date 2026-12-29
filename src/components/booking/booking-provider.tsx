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
  selectedQuantity: 1 | 2;
  /** Select a category from the pricing grid and scroll to the wizard. */
  selectTier: (slug: string) => void;
  /** Select 1 or 2 people from the ticket cards and scroll to the wizard. */
  selectAttendees: (count: 1 | 2, slug?: string) => void;
  /** Select a category inside the wizard without scrolling. */
  setSelectedSlug: (slug: string) => void;
  /** Update attendee count inside the wizard without scrolling. */
  setSelectedQuantity: (count: 1 | 2) => void;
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
  const [selectedQuantity, setSelectedQuantity] = useState<1 | 2>(1);

  const scrollToBooking = useCallback(() => {
    window.requestAnimationFrame(() => {
      document
        .getElementById("booking")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    window.history.replaceState(null, "", "#booking");
  }, []);

  const selectTier = useCallback(
    (slug: string) => {
      setSelectedSlug(slug);
      scrollToBooking();
    },
    [scrollToBooking],
  );

  const selectAttendees = useCallback(
    (count: 1 | 2, slug?: string) => {
      if (slug) setSelectedSlug(slug);
      setSelectedQuantity(count);
      scrollToBooking();
    },
    [scrollToBooking],
  );

  const value = useMemo(
    () => ({
      selectedSlug,
      selectedQuantity,
      selectTier,
      selectAttendees,
      setSelectedSlug,
      setSelectedQuantity,
    }),
    [selectedSlug, selectedQuantity, selectTier, selectAttendees],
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
