import { useQuery } from "@tanstack/react-query";

import { useAuthStore } from "../../../stores/auth-store";
import { fetchWelmDeliveryArea } from "../api/welm-vehicles";
import { COMPANY_VEHICLES_QUERY_KEY } from "./use-company-vehicles";

/** Delivery area of the car's branch; null when it does not deliver. */
export function useWelmDeliveryArea(vehicleId: string | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: [...COMPANY_VEHICLES_QUERY_KEY, "delivery-area", vehicleId],
    enabled: Boolean(accessToken && vehicleId),
    queryFn: () => fetchWelmDeliveryArea(vehicleId!),
    staleTime: 5 * 60 * 1000,
  });
}
