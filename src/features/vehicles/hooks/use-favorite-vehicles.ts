import { useQueries } from "@tanstack/react-query";

import { isEndpointMissing } from "../../../lib/api-error";
import { useAuthStore } from "../../../stores/auth-store";
import { useFavoritesStore } from "../../../stores/favorites-store";
import type { Vehicle } from "../../../types";
import { fetchWelmVehicle, mapWelmVehicleDto } from "../api/welm-vehicles";
import { COMPANY_VEHICLES_QUERY_KEY } from "./use-company-vehicles";

/** Saved cars, loaded one by one so each shows its current price and photo. */
export function useFavoriteVehicles() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const vehicleIds = useFavoritesStore((state) => state.vehicleIds);

  const results = useQueries({
    queries: vehicleIds.map((vehicleId) => ({
      queryKey: [...COMPANY_VEHICLES_QUERY_KEY, "detail", vehicleId],
      enabled: Boolean(accessToken),
      queryFn: async (): Promise<Vehicle> =>
        mapWelmVehicleDto(await fetchWelmVehicle(vehicleId)),
    })),
  });

  const vehicles = results
    .map((result) => result.data)
    .filter((vehicle): vehicle is Vehicle => Boolean(vehicle));
  // A car the company removed (404) is not an error worth a retry button.
  const failed = results.filter(
    (result) => result.isError && !isEndpointMissing(result.error),
  );

  return {
    vehicles,
    count: vehicleIds.length,
    isLoading: results.some((result) => result.isPending) && vehicles.length === 0,
    isError: failed.length > 0 && vehicles.length === 0,
    refetch: () => {
      results.forEach((result) => {
        void result.refetch();
      });
    },
  };
}
