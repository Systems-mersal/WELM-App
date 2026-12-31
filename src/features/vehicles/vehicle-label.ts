import type { Vehicle } from "../../types";

/** Display name and branch label for a Tajeer Plus car. */
export function vehicleLabel(
  vehicle: Pick<Vehicle, "id" | "displayName" | "brand" | "model" | "locationLabel">,
) {
  const name =
    vehicle.displayName?.trim() ||
    [vehicle.brand, vehicle.model].filter(Boolean).join(" ") ||
    vehicle.id;
  const location = vehicle.locationLabel?.trim() || undefined;
  return { name, location };
}

