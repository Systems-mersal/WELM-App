import type { ImageSourcePropType } from "react-native";

export type VehicleCategory =
  | "luxury"
  | "electric"
  | "sport"
  | "sedan"
  | "suv";

export interface Vehicle {
  id: string;
  displayName?: string;
  brand: string;
  model: string;
  year?: number;
  pricePerDay: number;
  rating: number;
  category: VehicleCategory;
  /** Main photo, shown on list cards. Brand mark when the car has no photo. */
  imageSource: ImageSourcePropType;
  /** false when `imageSource` is the placeholder mark. */
  hasPhoto: boolean;
  /** All photos in display order (first = main), shown in the details gallery. */
  gallery?: ImageSourcePropType[];
  /** Tajeer Plus branch the car is picked up from. */
  branchId?: string;
  /** Branch / city label from Tajeer Plus. */
  locationLabel?: string;
  latitude?: number;
  longitude?: number;
  /**
   * Distance in km the car's branch serves. Set per branch in Tajeer Plus;
   * the server already drops cars whose branch does not reach the customer.
   */
  branchRadiusKm?: number;
  seats: number;
  transmission: "automatic" | "manual";
  fuelType: string;
}
