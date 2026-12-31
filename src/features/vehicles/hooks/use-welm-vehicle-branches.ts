import { useQuery } from "@tanstack/react-query";

import { useAuthStore } from "../../../stores/auth-store";
import { fetchWelmVehicleBranches } from "../api/welm-vehicles";
import { COMPANY_VEHICLES_QUERY_KEY } from "./use-company-vehicles";

/** Branches of the car's company (return-location choices). */
export function useWelmVehicleBranches(vehicleId: string | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: [...COMPANY_VEHICLES_QUERY_KEY, "branches", vehicleId],
    enabled: Boolean(accessToken && vehicleId),
    queryFn: () => fetchWelmVehicleBranches(vehicleId!),
    staleTime: 5 * 60 * 1000,
  });
}
