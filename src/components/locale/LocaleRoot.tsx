import React, { useCallback, useRef } from "react";
import { View } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { PushBootstrap } from "../../features/notifications";
import { trackScreen } from "../../lib/analytics";
import { AppErrorBoundary } from "../feedback/AppErrorBoundary";
import { OfflineBanner } from "../feedback/OfflineBanner";
import { SessionRuntime } from "../feedback/SessionRuntime";
import { useRtl } from "../../hooks/useRtl";
import { navigationRef } from "../../navigation/navigation-ref";

interface LocaleRootProps {
  children: React.ReactNode;
}

/**
 * RN equivalent of DMS `<html lang dir>` + inner `dir` wrapper.
 * Applies LTR/RTL from the active language in place — no app reload.
 */
export function LocaleRoot({ children }: LocaleRootProps) {
  const { direction } = useRtl();
  const lastScreen = useRef<string | undefined>(undefined);

  const reportScreen = useCallback(() => {
    const name = navigationRef.getCurrentRoute()?.name;
    if (name && name !== lastScreen.current) {
      lastScreen.current = name;
      trackScreen(name);
    }
  }, []);

  return (
    <View style={{ flex: 1, direction }}>
      <AppErrorBoundary>
        <NavigationContainer
          ref={navigationRef}
          direction={direction}
          onReady={reportScreen}
          onStateChange={reportScreen}
        >
          <StatusBar style="dark" />
          {children}
          <PushBootstrap />
          <SessionRuntime />
          <OfflineBanner />
        </NavigationContainer>
      </AppErrorBoundary>
    </View>
  );
}
