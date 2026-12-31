import AsyncStorage from "@react-native-async-storage/async-storage";

import { parseCityKey, type CityKey } from "../constants/search-cities";

const LOCATION_KEY = "welm.deviceLocation.v1";

export type StoredLocationStatus = "granted" | "denied" | "skipped" | "city";

export type StoredDeviceLocation = {
  status: StoredLocationStatus;
  latitude?: number;
  longitude?: number;
  cityKey?: CityKey;
};

function isStoredStatus(value: string | undefined): value is StoredLocationStatus {
  return (
    value === "granted" ||
    value === "denied" ||
    value === "skipped" ||
    value === "city"
  );
}

export async function loadDeviceLocation(): Promise<StoredDeviceLocation | null> {
  const raw = await AsyncStorage.getItem(LOCATION_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<StoredDeviceLocation>;
    if (!isStoredStatus(parsed.status)) {
      return null;
    }
    const cityKey = parseCityKey(
      typeof parsed.cityKey === "string" ? parsed.cityKey : undefined,
    );
    return {
      status: parsed.status,
      latitude:
        typeof parsed.latitude === "number" ? parsed.latitude : undefined,
      longitude:
        typeof parsed.longitude === "number" ? parsed.longitude : undefined,
      cityKey: cityKey ?? undefined,
    };
  } catch {
    return null;
  }
}

export async function saveDeviceLocation(
  location: StoredDeviceLocation,
): Promise<void> {
  await AsyncStorage.setItem(LOCATION_KEY, JSON.stringify(location));
}
