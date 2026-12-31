import type { ImageSourcePropType } from "react-native";

import placeholderMark from "../../../assets/brand/welm-mark.png";
import { apiClient } from "../../../lib/api-client";
import { isEndpointMissing } from "../../../lib/api-error";
import {
  parseDeliveryArea,
  type DeliveryArea,
} from "../../../lib/delivery-area";
import type { Vehicle, VehicleCategory } from "../../../types";

export type WelmVehicleDto = {
  id: string;
  displayNumber: string | null;
  make: string;
  model: string;
  year: number | null;
  color: string | null;
  carClass: string | null;
  photos: string[];
  dailyRate: number;
  monthlyRate: number | null;
  branch: {
    id: string | null;
    name: string | null;
    city: string | null;
    latitude?: number | null;
    longitude?: number | null;
    /** Radius in km this branch serves, set in Tajeer Plus. */
    radiusKm?: number | null;
  };
  status: string;
};

export type WelmVehiclesResponse = {
  vehicles: WelmVehicleDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
};

export type WelmVehicleDetailResponse = {
  vehicle: WelmVehicleDto;
};

const FALLBACK_IMAGE: ImageSourcePropType = placeholderMark;

function mapCarClass(carClass: string | null): VehicleCategory {
  const value = (carClass ?? "").toLowerCase();
  if (value.includes("suv") || value.includes("crossover")) {
    return "suv";
  }
  if (value.includes("sport") || value.includes("coupe")) {
    return "sport";
  }
  if (value.includes("electric") || value.includes("ev")) {
    return "electric";
  }
  if (value.includes("luxury") || value.includes("premium")) {
    return "luxury";
  }
  if (value.includes("sedan") || value.includes("saloon")) {
    return "sedan";
  }
  return "luxury";
}

export function mapWelmVehicleDto(dto: WelmVehicleDto): Vehicle {
  const make = dto.make?.trim() || "Vehicle";
  const model = dto.model?.trim() || "";
  const displayName = [make, model].filter(Boolean).join(" ");
  const photoUris = (dto.photos ?? [])
    .map((url) => url?.trim())
    .filter((url): url is string => Boolean(url));
  const photoUri = photoUris[0];
  const branchLabel = dto.branch.name?.trim() || dto.branch.city?.trim();

  return {
    id: dto.id,
    displayName,
    brand: make,
    model: model || make,
    year: dto.year ?? undefined,
    pricePerDay: dto.dailyRate || 0,
    rating: 0,
    category: mapCarClass(dto.carClass),
    imageSource: photoUri ? { uri: photoUri } : FALLBACK_IMAGE,
    hasPhoto: Boolean(photoUri),
    gallery: photoUris.map((uri) => ({ uri })),
    branchId: dto.branch.id ?? undefined,
    locationLabel: branchLabel,
    latitude: dto.branch.latitude ?? undefined,
    longitude: dto.branch.longitude ?? undefined,
    branchRadiusKm:
      typeof dto.branch.radiusKm === "number" && dto.branch.radiusKm > 0
        ? dto.branch.radiusKm
        : undefined,
    seats: 5,
    transmission: "automatic",
    fuelType: "petrol",
  };
}

export async function fetchWelmVehicles(options?: {
  page?: number;
  limit?: number;
  search?: string;
  latitude?: number;
  longitude?: number;
}): Promise<WelmVehiclesResponse> {
  // Each branch has its own fixed radius in Tajeer Plus. The server applies
  // it, so the app sends only where the customer is.
  const { data } = await apiClient.get<WelmVehiclesResponse>("/api/welm/vehicles", {
    params: {
      page: options?.page ?? 1,
      limit: options?.limit ?? 40,
      search: options?.search || undefined,
      latitude: options?.latitude,
      longitude: options?.longitude,
    },
  });
  return data;
}

export async function fetchWelmVehicle(
  vehicleId: string,
): Promise<WelmVehicleDto> {
  const { data } = await apiClient.get<WelmVehicleDetailResponse>(
    `/api/welm/vehicles/${vehicleId}`,
  );
  if (!data?.vehicle?.id) {
    throw new Error("Invalid vehicle response");
  }
  return data.vehicle;
}

export type WelmBranchDto = {
  id: string;
  name: string;
  city: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

/**
 * GET /api/welm/vehicles/:id/branches — branches of the car's company where
 * the car can be returned. Empty when Tajeer Plus does not serve it yet.
 */
export async function fetchWelmVehicleBranches(
  vehicleId: string,
): Promise<WelmBranchDto[]> {
  try {
    const { data } = await apiClient.get<{ branches?: WelmBranchDto[] }>(
      `/api/welm/vehicles/${vehicleId}/branches`,
    );
    return (data?.branches ?? []).filter(
      (branch) => Boolean(branch?.id) && Boolean(branch?.name?.trim()),
    );
  } catch (error) {
    if (isEndpointMissing(error)) {
      return [];
    }
    throw error;
  }
}

/**
 * GET /api/welm/vehicles/:id/delivery-area — the area the car's branch
 * delivers to, drawn in Tajeer Plus. Null when the branch does not deliver,
 * or when the server does not serve this route yet.
 */
export async function fetchWelmDeliveryArea(
  vehicleId: string,
): Promise<DeliveryArea | null> {
  try {
    const { data } = await apiClient.get<{ deliveryArea?: unknown }>(
      `/api/welm/vehicles/${vehicleId}/delivery-area`,
    );
    return parseDeliveryArea(data?.deliveryArea);
  } catch (error) {
    if (isEndpointMissing(error)) {
      return null;
    }
    throw error;
  }
}

/** Case-insensitive match on make, model, year and branch for Home search. */
export function filterVehiclesByQuery(
  vehicles: Vehicle[],
  query: string,
): Vehicle[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) {
    return vehicles;
  }
  return vehicles.filter((vehicle) => {
    const haystack = [
      vehicle.displayName,
      vehicle.brand,
      vehicle.model,
      vehicle.year ? String(vehicle.year) : "",
      vehicle.locationLabel,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}
