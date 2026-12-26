import { isAxiosError } from "axios";

import { apiClient } from "../../../lib/api-client";
import { isEndpointMissing } from "../../../lib/api-error";

export type WelmBookingTimelineStep = {
  key:
    | "pending_approval"
    | "approved"
    | "contract_creation"
    | "awaiting_payment"
    | "vehicle_delivered";
  status: "done" | "current" | "upcoming";
};

export type WelmDeliveryLocation = {
  latitude: number;
  longitude: number;
  address?: string | null;
};

export type WelmBookingDto = {
  id: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  paymentStatus?: "none" | "awaiting" | "paid" | "failed";
  vehicleId: string;
  vehicle: {
    id: string;
    make: string;
    model: string;
    displayNumber: string | null;
    photos: string[];
    dailyRate: number;
    branch: { id: string | null; name: string | null; city: string | null };
  } | null;
  startAt: string;
  endAt: string;
  pickupLocation: string | null;
  returnLocation: string | null;
  extras?: { code?: string; name?: string; amount?: number }[];
  /** The customer asked to rent without a deposit. */
  withoutDeposit?: boolean;
  /** Set when the company delivers the car instead of a branch pickup. */
  deliveryLocation?: WelmDeliveryLocation | null;
  quotedDailyRate: number;
  quotedDays: number;
  quotedExtrasTotal: number;
  quotedSubtotal: number;
  quotedVat: number;
  quotedTotal: number;
  currency: string;
  contractId: string | null;
  createdAt: string;
  timeline: WelmBookingTimelineStep[];
};

export const VAT_RATE = 0.15;

/**
 * Tajeer rejects a daily contract longer than this with
 * server.error.create.contract.max.days.exceeded.
 */
export const WELM_MAX_RENTAL_DAYS = 30;

export function computeInclusiveDays(start: Date, end: Date): number {
  const startUtc = Date.UTC(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
  );
  const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.max(1, Math.floor((endUtc - startUtc) / 86_400_000) + 1);
}

export function computeLocalQuote(dailyRate: number, days: number, extrasTotal = 0) {
  const rental = Math.max(0, dailyRate) * Math.max(1, days);
  const subtotal = rental + Math.max(0, extrasTotal);
  const vat = Math.round(subtotal * VAT_RATE * 100) / 100;
  const total = Math.round((subtotal + vat) * 100) / 100;
  return {
    quotedDays: Math.max(1, days),
    quotedDailyRate: Math.max(0, dailyRate),
    quotedExtrasTotal: Math.max(0, extrasTotal),
    quotedSubtotal: Math.round(subtotal * 100) / 100,
    quotedVat: vat,
    quotedTotal: total,
  };
}

export function toStartOfDayIso(date: Date, hour = 10, minute = 0): string {
  const d = new Date(date);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function toEndOfDayIso(date: Date, hour = 16, minute = 0): string {
  const d = new Date(date);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export async function createWelmBooking(input: {
  vehicleId: string;
  startAt: string;
  endAt: string;
  pickupLocation?: string | null;
  returnLocation?: string | null;
  /** Tajeer Plus branch ids behind the two location labels. */
  pickupBranchId?: string | null;
  returnBranchId?: string | null;
  /**
   * `code` identifies the extra. `name` / `amount` are the values the app
   * showed; the server prices the booking from its own catalog.
   */
  extras?: { code: string; name?: string; amount?: number }[];
  /**
   * The customer chose to rent without a deposit. The Draft contract the
   * company creates from this request then carries no deposit.
   */
  withoutDeposit?: boolean;
  /**
   * Deliver the car here instead of a branch pickup. Tajeer Plus rejects it
   * with 400 `delivery_outside_area` / `delivery_not_available`.
   */
  deliveryLocation?: WelmDeliveryLocation | null;
}): Promise<WelmBookingDto> {
  const { data } = await apiClient.post<{ booking: WelmBookingDto }>(
    "/api/welm/bookings",
    input,
  );
  if (!data?.booking?.id) {
    throw new Error("Invalid booking response");
  }
  return data.booking;
}

export async function fetchWelmBookings(): Promise<WelmBookingDto[]> {
  const { data } = await apiClient.get<{ bookings: WelmBookingDto[] }>(
    "/api/welm/bookings",
  );
  return data?.bookings ?? [];
}

export async function fetchWelmBooking(
  bookingId: string,
): Promise<WelmBookingDto> {
  const { data } = await apiClient.get<{ booking: WelmBookingDto }>(
    `/api/welm/bookings/${bookingId}`,
  );
  if (!data?.booking?.id) {
    throw new Error("Invalid booking response");
  }
  return data.booking;
}

export async function confirmWelmBookingPayment(input: {
  bookingId: string;
  paymentIntentId: string;
  amountCents: number;
  currency?: string;
}): Promise<WelmBookingDto> {
  const { data } = await apiClient.post<{ booking: WelmBookingDto }>(
    `/api/welm/bookings/${input.bookingId}/confirm-payment`,
    {
      paymentIntentId: input.paymentIntentId,
      amountCents: input.amountCents,
      currency: input.currency ?? "sar",
    },
  );
  if (!data?.booking?.id) {
    throw new Error("Invalid confirm-payment response");
  }
  return data.booking;
}

export async function skipWelmBookingPayment(
  bookingId: string,
): Promise<WelmBookingDto> {
  try {
    const { data } = await apiClient.post<{
      booking?: WelmBookingDto;
      error?: string;
    }>(`/api/welm/bookings/${bookingId}/skip-payment`);
    if (!data?.booking?.id) {
      throw new Error(data?.error || "Invalid skip-payment response");
    }
    return data.booking;
  } catch (error) {
    if (isAxiosError(error)) {
      const body = error.response?.data as { error?: string } | undefined;
      throw new Error(body?.error || "Payment skip is disabled");
    }
    throw error;
  }
}

/**
 * POST /api/welm/bookings/:id/cancel — customer cancels their own request.
 * Allowed while the request is pending, or approved with no contract yet.
 */
export async function cancelWelmBooking(
  bookingId: string,
): Promise<WelmBookingDto> {
  const { data } = await apiClient.post<{ booking: WelmBookingDto }>(
    `/api/welm/bookings/${bookingId}/cancel`,
  );
  if (!data?.booking?.id) {
    throw new Error("Invalid cancel response");
  }
  return data.booking;
}

/** Mirrors the staff rule: no cancel once a contract exists. */
export function canCancelBooking(
  booking: Pick<WelmBookingDto, "status" | "contractId">,
): boolean {
  if (booking.status === "pending") {
    return true;
  }
  return booking.status === "approved" && !booking.contractId;
}

/** Vehicle handed over: the rental is running. */
export function isBookingActive(
  booking: Pick<WelmBookingDto, "status" | "timeline">,
): boolean {
  return (
    booking.status === "approved" &&
    booking.timeline.some(
      (step) => step.key === "vehicle_delivered" && step.status !== "upcoming",
    )
  );
}

/** 0..1 share of the rental period that has passed. */
export function bookingProgress(
  booking: Pick<WelmBookingDto, "startAt" | "endAt">,
  now: Date = new Date(),
): number {
  const start = Date.parse(booking.startAt);
  const end = Date.parse(booking.endAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return 0;
  }
  return Math.min(1, Math.max(0, (now.getTime() - start) / (end - start)));
}

export function bookingVehicleName(
  booking: Pick<WelmBookingDto, "vehicle" | "vehicleId">,
): string {
  const name = booking.vehicle
    ? [booking.vehicle.make, booking.vehicle.model].filter(Boolean).join(" ")
    : "";
  return name.trim() || booking.vehicleId;
}

export type WelmExtraUnit = "per_day" | "per_rental";

export type WelmExtraDto = {
  code: string;
  name: string;
  nameAr?: string | null;
  description?: string | null;
  descriptionAr?: string | null;
  /** Price before VAT, in the booking currency. */
  amount: number;
  unit: WelmExtraUnit;
};

/**
 * GET /api/welm/vehicles/:id/extras — extras the car's company offers.
 * Empty when Tajeer Plus does not serve it yet, so the step shows no extras
 * instead of invented ones.
 */
export async function fetchWelmVehicleExtras(
  vehicleId: string,
): Promise<WelmExtraDto[]> {
  try {
    const { data } = await apiClient.get<{ extras?: WelmExtraDto[] }>(
      `/api/welm/vehicles/${vehicleId}/extras`,
    );
    return (data?.extras ?? [])
      .filter((extra) => Boolean(extra?.code) && Boolean(extra?.name))
      .map((extra) => ({
        ...extra,
        amount: Math.max(0, Number(extra.amount) || 0),
        unit: extra.unit === "per_rental" ? "per_rental" : "per_day",
      }));
  } catch (error) {
    if (isEndpointMissing(error)) {
      return [];
    }
    throw error;
  }
}

/** What one extra adds to the rental before VAT. */
export function extraLineAmount(
  extra: Pick<WelmExtraDto, "amount" | "unit">,
  days: number,
): number {
  const amount = Math.max(0, extra.amount);
  return extra.unit === "per_day" ? amount * Math.max(1, days) : amount;
}

export function computeExtrasTotal(
  extras: Pick<WelmExtraDto, "amount" | "unit">[],
  days: number,
): number {
  return extras.reduce((sum, extra) => sum + extraLineAmount(extra, days), 0);
}

export type WelmBookingQuote = {
  quotedDays: number;
  quotedDailyRate: number;
  quotedExtrasTotal: number;
  quotedSubtotal: number;
  quotedVat: number;
  quotedTotal: number;
  currency?: string;
};

/**
 * POST /api/welm/bookings/quote — server-side price for the review step.
 * `null` when Tajeer Plus does not serve it yet; the caller then shows its
 * own estimate and the booking response carries the final numbers.
 */
export async function fetchWelmBookingQuote(input: {
  vehicleId: string;
  startAt: string;
  endAt: string;
  extras: string[];
}): Promise<WelmBookingQuote | null> {
  try {
    const { data } = await apiClient.post<{ quote?: WelmBookingQuote }>(
      "/api/welm/bookings/quote",
      input,
    );
    const quote = data?.quote;
    if (!quote || typeof quote.quotedTotal !== "number") {
      return null;
    }
    return quote;
  } catch (error) {
    if (isEndpointMissing(error)) {
      return null;
    }
    throw error;
  }
}

export function bookingNeedsPayment(booking: WelmBookingDto): boolean {
  if (booking.paymentStatus === "awaiting") return true;
  if (booking.paymentStatus === "paid") return false;
  return booking.timeline.some(
    (s) => s.key === "awaiting_payment" && s.status === "current",
  );
}

export function quotedTotalToCents(quotedTotal: number): number {
  return Math.round(Math.max(0, quotedTotal) * 100);
}
