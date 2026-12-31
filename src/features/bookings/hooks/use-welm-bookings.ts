import { useCallback } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";

import { useAuthStore } from "../../../stores/auth-store";
import {
  fetchWelmBooking,
  fetchWelmBookingQuote,
  fetchWelmBookings,
  fetchWelmVehicleExtras,
} from "../api/welm-bookings";

export const WELM_BOOKINGS_QUERY_KEY = ["welm", "bookings"] as const;

export function useWelmBookings() {
  const accessToken = useAuthStore((state) => state.accessToken);

  const query = useQuery({
    queryKey: [...WELM_BOOKINGS_QUERY_KEY, accessToken ? "auth" : "anon"],
    enabled: Boolean(accessToken),
    queryFn: fetchWelmBookings,
    staleTime: 0,
    refetchOnMount: false,
  });

  useFocusEffect(
    useCallback(() => {
      if (!accessToken) {
        return;
      }
      void query.refetch();
    }, [accessToken, query.refetch]),
  );

  const hasData = (query.data?.length ?? 0) > 0;

  return {
    bookings: query.data ?? [],
    isLoading: query.isPending && !hasData,
    isRefreshing: query.isFetching && !query.isPending,
    isError: query.isError,
    refetch: query.refetch,
    isEmpty: !query.isPending && (query.data?.length ?? 0) === 0,
  };
}

export function useWelmBooking(bookingId: string | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: [...WELM_BOOKINGS_QUERY_KEY, "detail", bookingId],
    enabled: Boolean(accessToken && bookingId),
    queryFn: () => fetchWelmBooking(bookingId!),
  });
}

/** Extras the car's company offers (booking step 2). */
export function useWelmVehicleExtras(vehicleId: string | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: [...WELM_BOOKINGS_QUERY_KEY, "extras", vehicleId],
    enabled: Boolean(accessToken && vehicleId),
    queryFn: () => fetchWelmVehicleExtras(vehicleId!),
    staleTime: 5 * 60 * 1000,
  });
}

/** Server price for the review step. `data` is null on older servers. */
export function useWelmBookingQuote(
  input: {
    vehicleId: string;
    startAt: string;
    endAt: string;
    extras: string[];
  } | null,
) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: [
      ...WELM_BOOKINGS_QUERY_KEY,
      "quote",
      input?.vehicleId,
      input?.startAt,
      input?.endAt,
      input?.extras.join(","),
    ],
    enabled: Boolean(accessToken && input),
    queryFn: () => fetchWelmBookingQuote(input!),
    staleTime: 0,
    retry: 1,
  });
}
