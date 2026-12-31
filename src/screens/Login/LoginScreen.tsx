import React, { useCallback, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { WelmLogo } from "../../components/brand/WelmLogo";
import { AppButton } from "../../components/buttons/AppButton";
import { InlineErrorBanner } from "../../components/common/InlineErrorBanner";
import { Screen } from "../../components/common/Screen";
import { AppInput } from "../../components/forms/AppInput";
import { AppIcon } from "../../components/icons/AppIcon";
import { AppText } from "../../components/typography/AppText";
import {
  exchangeSocialCredential,
  loginWelmAccount,
  mapWelmSessionToAuthUser,
  reportWelmAuthFailure,
  startWelmPhoneLogin,
  routeAfterWelmAuth,
  routePastAuthGate,
  routeToEmailOtp,
  routeToHome,
  signInWithAppleToWelm,
  signInWithSocial,
  SocialAuthStatus,
  SocialProvider,
  useAuthStore,
  WelmAuthApiError,
  welmAccountErrorKey,
  welmAuthUserMessage,
} from "../../features/auth";
import { useRtl } from "../../hooks/useRtl";
import type { RootStackParamList } from "../../navigation/types";
import { colors } from "../../theme/colors";
import { fontFamily, fontSize } from "../../theme/typography";
import {
  isValidSaudiMobile,
  normalizeSaudiMobile,
} from "../../utils/saudi-mobile";

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function LoginScreen({ navigation }: Props) {
  const { t } = useTranslation(["login", "common"]);
  const { textAlign } = useRtl();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [emailBusy, setEmailBusy] = useState(false);
  const [phone, setPhone] = useState("");
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [socialBusy, setSocialBusy] = useState(false);

  const handleContinue = useCallback(async () => {
    if (phoneBusy || emailBusy) {
      return;
    }
    if (!isValidSaudiMobile(phone)) {
      setAuthError(t("phone-invalid"));
      return;
    }

    const e164 = `+966${normalizeSaudiMobile(phone)}`;
    setAuthError(null);
    setPhoneBusy(true);
    try {
      const started = await startWelmPhoneLogin(e164);
      navigation.navigate("Otp", {
        phone: started.phone,
        intent: "phone",
        debugCode: started.debugCode,
      });
    } catch (error) {
      const accountKey = welmAccountErrorKey(error);
      const message = accountKey
        ? t(accountKey)
        : error instanceof WelmAuthApiError && error.status === 403
          ? t("not-consumer")
          : welmAuthUserMessage(error, {
              unavailable: t("common:auth.api-unavailable"),
              fallback: t("common:error"),
            });
      setAuthError(message);
      reportWelmAuthFailure(error, message, t("common:error"));
    } finally {
      setPhoneBusy(false);
    }
  }, [emailBusy, navigation, phone, phoneBusy, t]);

  const handleCreateAccount = useCallback(() => {
    navigation.navigate("CreateAccount");
  }, [navigation]);

  const handleEmailSignIn = useCallback(async () => {
    const normalizedEmail = email.trim();
    let valid = true;

    if (!isValidEmail(normalizedEmail)) {
      setEmailError(t("email-invalid"));
      valid = false;
    } else {
      setEmailError(null);
    }

    if (!password) {
      setPasswordError(t("password-required"));
      valid = false;
    } else {
      setPasswordError(null);
    }

    if (!valid || emailBusy) {
      return;
    }

    setAuthError(null);
    setEmailBusy(true);
    try {
      const session = await loginWelmAccount(normalizedEmail, password);
      useAuthStore
        .getState()
        .setSession(
          session.accessToken,
          { ...mapWelmSessionToAuthUser(session), signInMethod: "email" },
          session.refreshToken,
        );
      if (session.user.emailVerified === false) {
        await routeToEmailOtp(navigation, session.user.email ?? normalizedEmail);
      } else if (session.isNew) {
        routePastAuthGate(navigation);
      } else {
        routeToHome(navigation);
      }
    } catch (error) {
      const accountKey = welmAccountErrorKey(error);
      const message = accountKey
        ? t(accountKey)
        : error instanceof WelmAuthApiError && error.status === 403
          ? t("not-consumer")
          : error instanceof WelmAuthApiError && error.status === 401
            ? t("invalid-credentials")
            : welmAuthUserMessage(error, {
                unavailable: t("common:auth.api-unavailable"),
                fallback: t("invalid-credentials"),
              });
      setAuthError(message);
      reportWelmAuthFailure(error, message, t("common:error"));
    } finally {
      setEmailBusy(false);
    }
  }, [email, emailBusy, navigation, password, t]);

  const handleSocialPress = useCallback(
    async (provider: SocialProvider) => {
      if (socialBusy || emailBusy) {
        return;
      }
      setSocialBusy(true);
      try {
        if (provider === SocialProvider.APPLE) {
          const result = await signInWithAppleToWelm();
          if (
            result.status === SocialAuthStatus.CANCELLED ||
            result.status === SocialAuthStatus.UNAVAILABLE
          ) {
            return;
          }
          if (result.status === SocialAuthStatus.FAILED) {
            reportWelmAuthFailure(result, t("common:error"), t("common:error"));
            return;
          }
          routeAfterWelmAuth(navigation, result.session, "apple", "login");
          return;
        }

        const result = await signInWithSocial(provider);
        if (result.status === SocialAuthStatus.CANCELLED) {
          return;
        }
        if (result.status === SocialAuthStatus.UNAVAILABLE) {
          reportWelmAuthFailure(result, t("common:error"), t("common:error"));
          return;
        }
        if (result.status === SocialAuthStatus.FAILED) {
          reportWelmAuthFailure(
            result,
            result.message?.trim() || t("common:error"),
            t("common:error"),
          );
          return;
        }

        try {
          const session = await exchangeSocialCredential(result);
          routeAfterWelmAuth(navigation, session, provider, "login");
        } catch (error) {
          const message = welmAuthUserMessage(error, {
            unavailable: t("common:auth.api-unavailable"),
            fallback: t("common:error"),
          });
          reportWelmAuthFailure(error, message, t("common:error"));
        }
      } catch (error) {
        if (provider === SocialProvider.APPLE) {
          const message = welmAuthUserMessage(error, {
            unavailable: t("common:auth.api-unavailable"),
            fallback: t("common:error"),
          });
          reportWelmAuthFailure(error, message, t("common:error"));
        }
      } finally {
        setSocialBusy(false);
      }
    },
    [emailBusy, navigation, socialBusy, t],
  );

  return (
    <Screen
      keyboard
      edges={["top", "bottom"]}
      className="bg-white"
      contentClassName="justify-between"
    >
      <View>
        <View className="mt-4 items-center">
          <WelmLogo width={180} />
        </View>

        <View className="mt-10 items-center gap-3">
          <AppText
            className="text-center text-text"
            style={{ fontFamily: fontFamily.bold, fontSize: fontSize.xxl, lineHeight: 32 }}
          >
            {t("welcome")}
          </AppText>
          <AppText
            className="text-center text-textMuted"
            style={{ fontFamily: fontFamily.semibold, fontSize: fontSize.label, lineHeight: 22 }}
          >
            {t("subtitle")}
          </AppText>
        </View>

        <View className="mt-10 gap-4">
          <AppInput
            label={t("email")}
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              if (emailError) {
                setEmailError(null);
              }
            }}
            placeholder={t("email-placeholder")}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            error={emailError ?? undefined}
          />

          <AppInput
            label={t("password")}
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              if (passwordError) {
                setPasswordError(null);
              }
            }}
            placeholder={t("password-placeholder")}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="password"
            textContentType="password"
            error={passwordError ?? undefined}
            rightElement={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  showPassword ? t("hide-password") : t("show-password")
                }
                onPress={() => setShowPassword((current) => !current)}
                hitSlop={8}
                className="h-8 w-8 items-center justify-center"
              >
                <AppIcon
                  name={showPassword ? "eye-off" : "eye"}
                  size={20}
                  color={colors.textMuted}
                />
              </Pressable>
            }
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              navigation.navigate("ForgotPassword", {
                email: isValidEmail(email) ? email.trim() : undefined,
              });
            }}
            className="self-end"
          >
            <AppText variant="label" className="text-primary">
              {t("forgot-password")}
            </AppText>
          </Pressable>
        </View>

        {authError ? (
          <InlineErrorBanner
            message={authError}
            onDismiss={() => setAuthError(null)}
            dismissAccessibilityLabel={t("auth-error-dismiss")}
          />
        ) : null}

        <View className="mt-6">
          <AppButton
            label={t("sign-in")}
            onPress={() => {
              void handleEmailSignIn();
            }}
            loading={emailBusy}
          />
        </View>

        <View className="mt-8 flex-row items-center gap-4">
          <View className="h-px flex-1 bg-border" />
          <AppText variant="caption" muted>
            {t("or")}
          </AppText>
          <View className="h-px flex-1 bg-border" />
        </View>

        <View className="mt-8">
          <AppText variant="label" className="mb-2">
            {t("phone")}
          </AppText>
          <View className="h-14 flex-row items-center rounded-2xl border border-border bg-background px-4">
            <View className="flex-row items-center gap-2">
              <Text
                accessibilityLabel={t("common:a11y.country-sa")}
                style={{ fontSize: 18, lineHeight: 20 }}
              >
                🇸🇦
              </Text>
              <AppText variant="body" className="text-text">
                +966
              </AppText>
            </View>
            <View className="mx-3 h-6 w-px bg-border" />
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder={t("phone")}
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              returnKeyType="done"
              className="flex-1 text-text"
              style={{
                fontFamily: fontFamily.regular,
                fontSize: fontSize.body,
                textAlign,
                writingDirection: "ltr",
              }}
            />
          </View>
        </View>

        <View className="mt-6">
          <AppButton
            label={t("continue")}
            onPress={() => {
              void handleContinue();
            }}
            loading={phoneBusy}
          />
        </View>

        <View className="mt-8 flex-row items-center gap-4">
          <View className="h-px flex-1 bg-border" />
          <AppText variant="caption" muted>
            {t("or")}
          </AppText>
          <View className="h-px flex-1 bg-border" />
        </View>

        <View className="mt-6 flex-row items-center justify-center gap-4">
          {Platform.OS === "ios" ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common:a11y.sign-in-apple")}
              onPress={() => {
                void handleSocialPress(SocialProvider.APPLE);
              }}
              className="h-14 w-14 items-center justify-center rounded-full border border-border active:opacity-70"
            >
              <AppIcon name="apple" size={24} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("common:a11y.sign-in-google")}
            onPress={() => {
              void handleSocialPress(SocialProvider.GOOGLE);
            }}
            className="h-14 w-14 items-center justify-center rounded-full border border-border active:opacity-70"
          >
            <AppIcon name="google" size={24} />
          </Pressable>
        </View>
      </View>

      <View className="mt-10 flex-row flex-wrap items-center justify-center gap-1">
        <AppText variant="body" muted>
          {t("no-account")}
        </AppText>
        <Pressable accessibilityRole="button" onPress={handleCreateAccount} hitSlop={8}>
          <AppText variant="body" className="text-primary">
            {t("create-account")}
          </AppText>
        </Pressable>
      </View>
    </Screen>
  );
}
