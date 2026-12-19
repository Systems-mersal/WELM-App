import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

const KEY_PREFIX = "welm.favorites.";

type FavoritesState = {
  /** Account the list in memory belongs to. */
  userId: string | null;
  vehicleIds: string[];
  /** Load the saved list for this account (or clear on sign-out). */
  load: (userId: string | null) => Promise<void>;
  toggle: (vehicleId: string) => void;
  remove: (vehicleId: string) => void;
};

function persist(userId: string | null, vehicleIds: string[]): void {
  if (!userId) {
    return;
  }
  void AsyncStorage.setItem(
    `${KEY_PREFIX}${userId}`,
    JSON.stringify(vehicleIds),
  ).catch(() => {
    // The list still works for this run if the disk write fails.
  });
}

/**
 * Favorite cars, saved on this device per account.
 * Tajeer Plus has no favorites API, so the list does not follow the
 * customer to another phone.
 */
export const useFavoritesStore = create<FavoritesState>((set, get) => ({
  userId: null,
  vehicleIds: [],
  load: async (userId) => {
    if (!userId) {
      set({ userId: null, vehicleIds: [] });
      return;
    }
    if (get().userId === userId) {
      return;
    }
    set({ userId, vehicleIds: [] });
    try {
      const raw = await AsyncStorage.getItem(`${KEY_PREFIX}${userId}`);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      const vehicleIds = Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === "string")
        : [];
      // Ignore a late read after the account changed again.
      if (get().userId === userId) {
        set({ vehicleIds });
      }
    } catch {
      // Unreadable list: start empty.
    }
  },
  toggle: (vehicleId) => {
    const { userId, vehicleIds } = get();
    const next = vehicleIds.includes(vehicleId)
      ? vehicleIds.filter((id) => id !== vehicleId)
      : [vehicleId, ...vehicleIds];
    set({ vehicleIds: next });
    persist(userId, next);
  },
  remove: (vehicleId) => {
    const { userId, vehicleIds } = get();
    if (!vehicleIds.includes(vehicleId)) {
      return;
    }
    const next = vehicleIds.filter((id) => id !== vehicleId);
    set({ vehicleIds: next });
    persist(userId, next);
  },
}));
