import React from "react";
import { View } from "react-native";

import i18n from "../../i18n";
import { captureError } from "../../lib/monitoring";
import { AppButton } from "../buttons/AppButton";
import { AppText } from "../typography/AppText";

type State = { failed: boolean };

/**
 * Last line of defense: a render error shows a retry screen instead of a
 * blank app, and the error is reported.
 */
export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown): void {
    captureError(error, { boundary: "app" });
  }

  render(): React.ReactNode {
    if (!this.state.failed) {
      return this.props.children;
    }
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background px-8">
        <AppText variant="title" className="text-center">
          {i18n.t("common:crash.title")}
        </AppText>
        <AppText variant="body" muted className="text-center">
          {i18n.t("common:crash.message")}
        </AppText>
        <AppButton
          label={i18n.t("common:retry")}
          onPress={() => this.setState({ failed: false })}
        />
      </View>
    );
  }
}
