import { create } from "zustand";

type NetworkState = {
  /** true after a request failed to reach Tajeer Plus; cleared by the next reply. */
  offline: boolean;
  setOffline: (offline: boolean) => void;
};

/**
 * Reachability inferred from real API traffic, so no extra native module is
 * needed. Any reply (even an error status) means the server was reached.
 */
export const useNetworkStore = create<NetworkState>((set, get) => ({
  offline: false,
  setOffline: (offline) => {
    if (get().offline !== offline) {
      set({ offline });
    }
  },
}));
