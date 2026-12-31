import React from "react";
import { Pressable, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useNetworkStore } from "../../stores/network-store";
import { colors } from "../../theme/colors";
import { AppIcon } from "../icons/AppIcon";
import { AppText } from "../typography/AppText";

/**
 * Floating notice shown on every screen while Tajeer Plus cannot be reached.
 * "Retry" re-runs the visible screen's requests; the first reply hides it.
 */
export function OfflineBanner() {
  const { t } = useTranslation("common");
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const offline = useNetworkStore((state) => state.offline);

  if (!offline) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 items-center px-4"
      style={{ top: insets.top + 6 }}
    >
      <View
        accessibilityRole="alert"
        className="w-full flex-row items-center gap-3 rounded-lg bg-text px-4 py-3"
      >
        <AppIcon name="wifi-off" size={18} color={colors.white} />
        <AppText variant="caption" className="flex-1 text-start text-white">
          {t("offline.message")}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("retry")}
          hitSlop={8}
          onPress={() => {
            void queryClient.refetchQueries({ type: "active" });
          }}
          className="rounded-pill bg-white/15 px-3 py-1.5 active:opacity-70"
        >
          <AppText variant="caption" className="text-white">
            {t("retry")}
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}
