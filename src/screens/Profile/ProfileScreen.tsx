import React, { useCallback, useMemo, useRef, useState } from "react";
import { Alert, View } from "react-native";
import { CommonActions, useNavigation } from "@react-navigation/native";
import Constants from "expo-constants";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton } from "../../components/buttons/AppButton";
import { LanguageSwitcher } from "../../components/common/LanguageSwitcher";
import { AppText } from "../../components/typography/AppText";
import { Screen } from "../../components/common/Screen";
import {
  deleteWelmAccount,
  logoutWelmSession,
  WelmAuthApiError,
} from "../../features/auth";
import { unregisterWelmPushToken } from "../../features/notifications";
import { ProfileApplePaySection } from "../../payments";
import { resolveSignInMethod, useAuthStore } from "../../stores/auth-store";
import type { MainTabNavigationProp } from "../../navigation/types";
import { ProfileHeader, ProfileStats } from "./components/ProfileHeader";
import { SettingsRow } from "./components/SettingsRow";

export function ProfileScreen() {
  const { t } = useTranslation(["profile", "common"]);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<MainTabNavigationProp<"Profile">>();
  const clearSession = useAuthStore((state) => state.clearSession);
  const user = useAuthStore((state) => state.user);
  // Apple / Google / phone sign-ins have no WELM password to change.
  const hasPassword = !user?.provider && resolveSignInMethod(user) === "email";
  const [loggingOut, setLoggingOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const loggingOutRef = useRef(false);

  const topRows = useMemo(
    () =>
      [
        {
          key: "personalInfo",
          label: t("rows.personal-info"),
          onPress: () => navigation.navigate("EditPersonalInfo"),
        },
        { key: "paymentMethods", label: t("rows.payment-methods") },
        {
          key: "notifications",
          label: t("rows.notifications"),
          onPress: () => navigation.navigate("Notifications"),
        },
        {
          key: "documents",
          label: t("rows.documents"),
          onPress: () => navigation.navigate("Documents"),
        },
        {
          key: "favorites",
          label: t("rows.favorites"),
          onPress: () => navigation.navigate("Favorites"),
        },
        ...(hasPassword
          ? [
              {
                key: "changePassword",
                label: t("rows.change-password"),
                onPress: () => navigation.navigate("ChangePassword"),
              },
            ]
          : []),
      ] as { key: string; label: string; onPress?: () => void }[],
    [hasPassword, navigation, t],
  );

  const bottomRows = useMemo(
    () => [
      { key: "support", label: t("rows.support") },
      {
        key: "terms",
        label: t("rows.terms"),
        onPress: () => navigation.navigate("Legal", { kind: "terms" }),
      },
      {
        key: "privacy",
        label: t("rows.privacy"),
        onPress: () => navigation.navigate("Legal", { kind: "privacy" }),
      },
    ],
    [navigation, t],
  );

  const leaveToLogin = useCallback(() => {
    clearSession();
    navigation.getParent()?.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: "Login" }],
      }),
    );
  }, [clearSession, navigation]);

  const performLogout = useCallback(async () => {
    if (loggingOutRef.current) {
      return;
    }
    loggingOutRef.current = true;
    setLoggingOut(true);
    try {
      await unregisterWelmPushToken();
      // Best-effort server revoke; local session always clears next.
      await logoutWelmSession();
    } catch {
      // Network / undeployed API — still sign out locally.
    } finally {
      leaveToLogin();
      loggingOutRef.current = false;
      setLoggingOut(false);
    }
  }, [leaveToLogin]);

  const handleLogout = useCallback(() => {
    if (loggingOutRef.current) {
      return;
    }
    Alert.alert(t("logout-title"), t("logout-message"), [
      { text: t("common:cancel"), style: "cancel" },
      {
        text: t("logout-confirm"),
        style: "destructive",
        onPress: () => {
          void performLogout();
        },
      },
    ]);
  }, [performLogout, t]);

  const performDelete = useCallback(async () => {
    if (loggingOutRef.current) {
      return;
    }
    loggingOutRef.current = true;
    setDeleting(true);
    try {
      // Drop the device token while the session can still authorize it.
      await unregisterWelmPushToken().catch(() => undefined);
      await deleteWelmAccount();
      Alert.alert(t("delete-account.done-title"), t("delete-account.done"));
      leaveToLogin();
    } catch (error) {
      const code = error instanceof WelmAuthApiError ? error : null;
      Alert.alert(
        t("delete-account.error-title"),
        code?.code === "undeployed" || code?.code === "disabled"
          ? t("delete-account.unavailable")
          : code?.serverCode === "active_booking"
            ? t("delete-account.active-booking")
            : t("delete-account.error"),
      );
    } finally {
      loggingOutRef.current = false;
      setDeleting(false);
    }
  }, [leaveToLogin, t]);

  const handleDelete = useCallback(() => {
    if (loggingOutRef.current) {
      return;
    }
    Alert.alert(t("delete-account.title"), t("delete-account.message"), [
      { text: t("common:cancel"), style: "cancel" },
      {
        text: t("delete-account.confirm"),
        style: "destructive",
        onPress: () => {
          void performDelete();
        },
      },
    ]);
  }, [performDelete, t]);

  return (
    <View className="flex-1 bg-background">
      <View
        className="bg-primaryDark px-6 pb-3"
        style={{ paddingTop: insets.top }}
      >
        <AppText variant="caption" className="mb-1 text-white/70">
          {t("title")}
        </AppText>
        <ProfileHeader />
      </View>

      <Screen
        scrollable
        edges={[]}
        className="bg-background"
        contentClassName="px-0"
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
      >
        <ProfileStats />

        <ProfileApplePaySection />

        <View className="px-6">
          <AppText variant="subtitle" className="mb-1 mt-6">
            {t("account-settings")}
          </AppText>

          <View className="mt-6 rounded-[20px] bg-white px-4">
            {topRows.map((row) => (
              <View key={row.key}>
                <SettingsRow label={row.label} onPress={row.onPress} />
              </View>
            ))}
            <LanguageSwitcher />
            {bottomRows.map((row) => (
              <View key={row.key}>
                <SettingsRow
                  label={row.label}
                  onPress={"onPress" in row ? row.onPress : undefined}
                />
              </View>
            ))}
          </View>

          <AppButton
            label={t("logout")}
            variant="outline"
            loading={loggingOut}
            disabled={loggingOut || deleting}
            className="mt-6 border-danger"
            textClassName="text-danger"
            onPress={handleLogout}
          />

          <AppButton
            label={t("delete-account.button")}
            variant="ghost"
            loading={deleting}
            disabled={loggingOut || deleting}
            className="mt-2"
            textClassName="text-danger"
            onPress={handleDelete}
          />

          <View className="mt-8 items-center pb-4">
            <AppText variant="caption" muted className="text-center">
              {t("copyright")}
            </AppText>
            <AppText variant="caption" muted className="mt-1">
              {t("version", { version: Constants.expoConfig?.version ?? "1.0.0" })}
            </AppText>
          </View>
        </View>
      </Screen>
    </View>
  );
}
