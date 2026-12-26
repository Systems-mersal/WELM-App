import { create } from "zustand";

/** One chosen extra, as the server catalog described it. */
export type BookingDraftExtra = {
  code: string;
  name: string;
  /** Line total before VAT for the selected days. */
  amount: number;
};

export type BookingDraftLocation = {
  /** Tajeer Plus branch id. */
  branchId: string | null;
  /** Branch name shown to the customer. */
  label: string;
};

export type BookingDraft = {
  vehicleId: string | null;
  startDate: string | null;
  endDate: string | null;
  /** Branch the car is collected from (the car's own branch). */
  pickupLocation: BookingDraftLocation | null;
  /** Branch the car goes back to; null = same as pickup. */
  returnLocation: BookingDraftLocation | null;
  extras: BookingDraftExtra[];
  /**
   * The customer asked to rent without a deposit. The rental company's
   * Draft contract is then created with no deposit to collect.
   */
  withoutDeposit: boolean;
  quotedDays: number;
  quotedDailyRate: number;
  quotedExtrasTotal: number;
  quotedSubtotal: number;
  quotedVat: number;
  quotedTotal: number;
  lastBookingId: string | null;
};

type BookingDraftState = BookingDraft & {
  setVehicleId: (vehicleId: string) => void;
  setDates: (startDate: string, endDate: string) => void;
  setLocations: (
    pickupLocation: BookingDraftLocation | null,
    returnLocation: BookingDraftLocation | null,
  ) => void;
  setQuote: (quote: {
    quotedDays: number;
    quotedDailyRate: number;
    quotedExtrasTotal?: number;
    quotedSubtotal: number;
    quotedVat: number;
    quotedTotal: number;
  }) => void;
  setExtras: (extras: BookingDraftExtra[]) => void;
  setWithoutDeposit: (withoutDeposit: boolean) => void;
  setLastBookingId: (id: string | null) => void;
  reset: () => void;
};

const initialDraft: BookingDraft = {
  vehicleId: null,
  startDate: null,
  endDate: null,
  pickupLocation: null,
  returnLocation: null,
  extras: [],
  withoutDeposit: false,
  quotedDays: 0,
  quotedDailyRate: 0,
  quotedExtrasTotal: 0,
  quotedSubtotal: 0,
  quotedVat: 0,
  quotedTotal: 0,
  lastBookingId: null,
};

/** In-progress booking draft across Dates → Extras → Review. */
export const useBookingDraftStore = create<BookingDraftState>((set) => ({
  ...initialDraft,
  setVehicleId: (vehicleId) => set({ vehicleId }),
  setDates: (startDate, endDate) => set({ startDate, endDate }),
  setLocations: (pickupLocation, returnLocation) =>
    set({ pickupLocation, returnLocation }),
  setQuote: (quote) =>
    set({
      quotedDays: quote.quotedDays,
      quotedDailyRate: quote.quotedDailyRate,
      quotedExtrasTotal: quote.quotedExtrasTotal ?? 0,
      quotedSubtotal: quote.quotedSubtotal,
      quotedVat: quote.quotedVat,
      quotedTotal: quote.quotedTotal,
    }),
  setExtras: (extras) => set({ extras }),
  setWithoutDeposit: (withoutDeposit) => set({ withoutDeposit }),
  setLastBookingId: (lastBookingId) => set({ lastBookingId }),
  reset: () => set(initialDraft),
}));
