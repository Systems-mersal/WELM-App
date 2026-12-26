import { AxiosError, type AxiosResponse } from "axios";

import { apiClient } from "../../../lib/api-client";
import {
  bookingProgress,
  canCancelBooking,
  computeExtrasTotal,
  computeInclusiveDays,
  computeLocalQuote,
  createWelmBooking,
  extraLineAmount,
  fetchWelmBookingQuote,
  fetchWelmVehicleExtras,
  isBookingActive,
} from "../api/welm-bookings";

jest.mock("../../../lib/api-client", () => ({
  apiClient: { get: jest.fn(), post: jest.fn() },
}));

const mockedGet = apiClient.get as jest.Mock;
const mockedPost = apiClient.post as jest.Mock;

function httpError(status: number): AxiosError {
  return new AxiosError("fail", "ERR_BAD_REQUEST", undefined, undefined, {
    status,
    data: {},
  } as AxiosResponse);
}

describe("rental days and local estimate", () => {
  it("counts both the pickup and the return day", () => {
    expect(computeInclusiveDays(new Date(2026, 0, 1), new Date(2026, 0, 1))).toBe(1);
    expect(computeInclusiveDays(new Date(2026, 0, 1), new Date(2026, 0, 5))).toBe(5);
  });

  it("adds 15% VAT on rental plus extras", () => {
    expect(computeLocalQuote(100, 3, 50)).toEqual({
      quotedDays: 3,
      quotedDailyRate: 100,
      quotedExtrasTotal: 50,
      quotedSubtotal: 350,
      quotedVat: 52.5,
      quotedTotal: 402.5,
    });
  });
});

describe("extras", () => {
  it("multiplies per-day extras by the rental days only", () => {
    expect(extraLineAmount({ amount: 30, unit: "per_day" }, 4)).toBe(120);
    expect(extraLineAmount({ amount: 100, unit: "per_rental" }, 4)).toBe(100);
    expect(
      computeExtrasTotal(
        [
          { amount: 30, unit: "per_day" },
          { amount: 100, unit: "per_rental" },
        ],
        4,
      ),
    ).toBe(220);
  });

  it("returns the server catalog", async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        extras: [
          { code: "gps", name: "GPS", amount: 30, unit: "per_day" },
          { code: "", name: "No code", amount: 1, unit: "per_day" },
        ],
      },
    });
    await expect(fetchWelmVehicleExtras("v1")).resolves.toEqual([
      { code: "gps", name: "GPS", amount: 30, unit: "per_day" },
    ]);
    expect(mockedGet).toHaveBeenCalledWith("/api/welm/vehicles/v1/extras");
  });

  it("shows no extras when the server has no extras route", async () => {
    mockedGet.mockRejectedValueOnce(httpError(404));
    await expect(fetchWelmVehicleExtras("v1")).resolves.toEqual([]);
  });

  it("surfaces a real server failure", async () => {
    mockedGet.mockRejectedValueOnce(httpError(500));
    await expect(fetchWelmVehicleExtras("v1")).rejects.toBeInstanceOf(AxiosError);
  });
});

describe("quote", () => {
  const input = { vehicleId: "v1", startAt: "a", endAt: "b", extras: ["gps"] };

  it("uses the server price", async () => {
    const quote = {
      quotedDays: 2,
      quotedDailyRate: 100,
      quotedExtrasTotal: 60,
      quotedSubtotal: 260,
      quotedVat: 39,
      quotedTotal: 299,
    };
    mockedPost.mockResolvedValueOnce({ data: { quote } });
    await expect(fetchWelmBookingQuote(input)).resolves.toEqual(quote);
  });

  it("falls back to the estimate on a server without the quote route", async () => {
    mockedPost.mockRejectedValueOnce(httpError(404));
    await expect(fetchWelmBookingQuote(input)).resolves.toBeNull();
  });
});

describe("booking state", () => {
  it("lets the customer cancel until a contract exists", () => {
    expect(canCancelBooking({ status: "pending", contractId: null })).toBe(true);
    expect(canCancelBooking({ status: "approved", contractId: null })).toBe(true);
    expect(canCancelBooking({ status: "approved", contractId: "c1" })).toBe(false);
    expect(canCancelBooking({ status: "rejected", contractId: null })).toBe(false);
    expect(canCancelBooking({ status: "cancelled", contractId: null })).toBe(false);
  });

  it("is active once the vehicle is handed over", () => {
    expect(
      isBookingActive({
        status: "approved",
        timeline: [{ key: "vehicle_delivered", status: "current" }],
      }),
    ).toBe(true);
    expect(
      isBookingActive({
        status: "approved",
        timeline: [{ key: "vehicle_delivered", status: "upcoming" }],
      }),
    ).toBe(false);
  });

  it("reports rental progress between 0 and 1", () => {
    const booking = {
      startAt: "2026-01-01T00:00:00.000Z",
      endAt: "2026-01-05T00:00:00.000Z",
    };
    expect(bookingProgress(booking, new Date("2025-12-31T00:00:00.000Z"))).toBe(0);
    expect(bookingProgress(booking, new Date("2026-01-03T00:00:00.000Z"))).toBe(0.5);
    expect(bookingProgress(booking, new Date("2026-02-01T00:00:00.000Z"))).toBe(1);
  });
});

describe("booking request", () => {
  beforeEach(() => mockedPost.mockReset());

  it("sends the customer's no-deposit choice with the request", async () => {
    mockedPost.mockResolvedValue({
      data: { booking: { id: "b1", withoutDeposit: true } },
    });
    const booking = await createWelmBooking({
      vehicleId: "v1",
      startAt: "2027-01-01T07:00:00.000Z",
      endAt: "2027-01-03T13:00:00.000Z",
      withoutDeposit: true,
    });
    expect(mockedPost).toHaveBeenCalledWith(
      "/api/welm/bookings",
      expect.objectContaining({ vehicleId: "v1", withoutDeposit: true }),
    );
    expect(booking.withoutDeposit).toBe(true);
  });

  it("sends the delivery point the customer picked", async () => {
    mockedPost.mockResolvedValue({ data: { booking: { id: "b2" } } });
    const deliveryLocation = {
      latitude: 24.71,
      longitude: 46.67,
      address: "Olaya St, Riyadh",
    };
    await createWelmBooking({
      vehicleId: "v1",
      startAt: "2027-01-01T07:00:00.000Z",
      endAt: "2027-01-03T13:00:00.000Z",
      deliveryLocation,
    });
    expect(mockedPost).toHaveBeenCalledWith(
      "/api/welm/bookings",
      expect.objectContaining({ deliveryLocation }),
    );
  });
});
