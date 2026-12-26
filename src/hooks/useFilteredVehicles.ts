import { useCompanyVehicles } from "../features/vehicles";
import type { Vehicle } from "../types";

/**
 * Available cars whose branch serves the current map pin. Tajeer Plus applies
 * each branch's own radius, so the list comes back already filtered.
 */
export function useFilteredVehicles(): {
  vehicles: Vehicle[];
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  refetch: () => void;
} {
  const { vehicles, isLoading, isError, isEmpty, refetch } =
    useCompanyVehicles();

  return {
    vehicles,
    isLoading,
    isError,
    isEmpty,
    refetch: () => {
      void refetch();
    },
  };
}
