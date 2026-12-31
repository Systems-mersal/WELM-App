import React, { useCallback, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";

import { AppButton } from "../../components/buttons/AppButton";
import { InlineErrorBanner } from "../../components/common/InlineErrorBanner";
import { Screen } from "../../components/common/Screen";
import { AppInput } from "../../components/forms/AppInput";
import { AppIcon } from "../../components/icons/AppIcon";
import { StackScreenHeader } from "../../components/layout/StackScreenHeader";
import { AppText } from "../../components/typography/AppText";
import {
  changeWelmPassword,
  WelmAuthApiError,
  welmAuthUserMessage,
} from "../../features/auth";
import type { RootStackParamList } from "../../navigation/types";
import { colors } from "../../theme/colors";

type Props = NativeStackScreenProps<RootStackParamList, "ChangePassword">;

/** Same minimum as Create Account and Forgot Password. */
const MIN_PASSWORD_LENGTH = 8;

function errorKey(error: unknown): string | null {
  if (!(error instanceof WelmAuthApiError)) {
    return null;
  }
  if (error.code === "undeployed" || error.code === "disabled") {
    return "change-password.unavailable";
  }
  switch (error.serverCode) {
    case "invalid_current_password":
      return "change-password.current-wrong";
    case "password_too_short":
      return "change-password.too-short";
    case "no_password":
      return "change-password.no-password";
    case "password_managed_in_tajeer_plus":
      // The login is also a Tajeer Plus account: its password is changed there.
      return "common:auth.password-managed-in-tajeer-plus";
    default:
      // Supabase-style 400/401 without a code: the current password failed.
      return error.status === 401 || error.status === 403
        ? "change-password.current-wrong"
        : null;
  }
}

export function ChangePasswordScreen({ navigation }: Props) {
  const { t } = useTranslation(["profile", "common"]);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nextError =
    touched && next.length < MIN_PASSWORD_LENGTH
      ? t("change-password.too-short", { min: MIN_PASSWORD_LENGTH })
      : touched && next === current
        ? t("change-password.same")
        : undefined;
  const confirmError =
    touched && confirm !== next ? t("change-password.mismatch") : undefined;
  const currentError =
    touched && !current ? t("change-password.current-required") : undefined;

  const valid =
    current.length > 0 &&
    next.length >= MIN_PASSWORD_LENGTH &&
    next !== current &&
    confirm === next;

  const save = useCallback(async () => {
    setTouched(true);
    setError(null);
    if (!valid || busy) {
      return;
    }
    setBusy(true);
    try {
      await changeWelmPassword(current, next);
      Alert.alert(
        t("change-password.success-title"),
        t("change-password.success"),
        [{ text: t("common:done"), onPress: () => navigation.goBack() }],
      );
    } catch (caught) {
      const key = errorKey(caught);
      setError(
        key
          ? t(key, { min: MIN_PASSWORD_LENGTH })
          : welmAuthUserMessage(caught, {
              unavailable: t("change-password.unavailable"),
              fallback: t("change-password.failed"),
            }),
      );
    } finally {
      setBusy(false);
    }
  }, [busy, current, navigation, next, t, valid]);

  const eye = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(show ? "change-password.hide" : "change-password.show")}
      hitSlop={8}
      onPress={() => setShow((value) => !value)}
    >
      <AppIcon name={show ? "eye-off" : "eye"} size={18} color={colors.textMuted} />
    </Pressable>
  );

  return (
    <Screen
      keyboard
      edges={["bottom"]}
      className="bg-background"
      contentClassName="pt-4"
      header={
        <StackScreenHeader
          title={t("change-password.title")}
          onBack={() => navigation.goBack()}
        />
      }
    >
      <AppText variant="body" muted className="mb-4 text-start">
        {t("change-password.subtitle")}
      </AppText>

      <View className="gap-4">
        <AppInput
          label={t("change-password.current")}
          value={current}
          onChangeText={setCurrent}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          autoComplete="current-password"
          error={currentError}
          rightElement={eye}
        />
        <AppInput
          label={t("change-password.new")}
          value={next}
          onChangeText={setNext}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          autoComplete="new-password"
          error={nextError}
        />
        <AppInput
          label={t("change-password.confirm")}
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          autoComplete="new-password"
          error={confirmError}
        />
      </View>

      {error ? (
        <InlineErrorBanner
          message={error}
          onDismiss={() => setError(null)}
          dismissAccessibilityLabel={t("common:cancel")}
        />
      ) : null}

      <AppButton
        label={t("change-password.save")}
        loading={busy}
        onPress={() => {
          void save();
        }}
        className="mt-6"
      />
    </Screen>
  );
}
