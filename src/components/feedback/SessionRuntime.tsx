import { useEffect, useRef } from "react";
import { Alert } from "react-native";
import { CommonActions } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";

import { isAuthGateRoute } from "../../features/notifications/open-from-push";
import i18n from "../../i18n";
import { setSessionExpiredHandler } from "../../lib/api-client";
import { setMonitoringUser } from "../../lib/monitoring";
import { navigationRef } from "../../navigation/navigation-ref";
import { useAuthStore } from "../../stores/auth-store";
import { useFavoritesStore } from "../../stores/favorites-store";

/**
 * Account-level side effects that belong to no single screen:
 * - an expired session (refresh failed) returns the customer to Login with
 *   a reason, instead of leaving them on a screen that can only fail;
 * - cached server data never carries over from one account to the next;
 * - the saved favorites of the signed-in account are loaded.
 */
export function SessionRuntime() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const previousUserId = useRef<string | null>(null);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      if (!navigationRef.isReady()) {
        return;
      }
      if (isAuthGateRoute(navigationRef.getCurrentRoute()?.name)) {
        return;
      }
      navigationRef.dispatch(
        CommonActions.reset({ index: 0, routes: [{ name: "Login" }] }),
      );
      Alert.alert(
        i18n.t("common:session-expired.title"),
        i18n.t("common:session-expired.message"),
      );
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  useEffect(() => {
    const previous = previousUserId.current;
    previousUserId.current = userId;
    if (previous && previous !== userId) {
      queryClient.clear();
    }
    setMonitoringUser(userId);
    void useFavoritesStore.getState().load(userId);
  }, [queryClient, userId]);

  return null;
}
