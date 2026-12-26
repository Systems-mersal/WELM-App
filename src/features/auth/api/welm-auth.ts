import axios from "axios";

import { getApiBaseUrl } from "../../../lib/api-base-url";
import { apiClient } from "../../../lib/api-client";
import {
  copyLocalProfileFields,
  useAuthStore,
  type AuthUser,
} from "../../../stores/auth-store";
import type { SocialAuthSuccess } from "../social/types";
import {
  WelmAuthApiError,
  type WelmAuthSession,
  type WelmMeResponse,
  type WelmPhoneStartResponse,
  type WelmPhoneVerifyResponse,
  type WelmEmailStartResponse,
  type WelmEmailVerifyResponse,
  type WelmPasswordForgotResponse,
  type WelmPasswordResetResponse,
  type WelmCompanyOption,
  type WelmSocialAuthRequest,
  type WelmProfilePatchRequest,
  type WelmProfilePatchResponse,
  type WelmPersonalPatchRequest,
  type WelmAvatarUploadResponse,
} from "./types";

const SOCIAL_PATH = "/api/welm/auth/social";
const REFRESH_PATH = "/api/welm/auth/refresh";
const LOGOUT_PATH = "/api/welm/auth/logout";
const ME_PATH = "/api/welm/auth/me";

function isAuthEnabled(): boolean {
  const flag = process.env.EXPO_PUBLIC_WELM_AUTH_ENABLED;
  // Default on when unset; set to "false" to block calls with a clear error.
  return flag !== "false" && flag !== "0";
}

function assertEnabled(): void {
  if (!isAuthEnabled()) {
    throw new WelmAuthApiError(
      "disabled",
      "WELM auth API is disabled (EXPO_PUBLIC_WELM_AUTH_ENABLED=false). Enable it after Tajeer Plus deploys /api/welm/auth/*.",
    );
  }
}

function mapAxiosError(error: unknown): WelmAuthApiError {
  if (error instanceof WelmAuthApiError) {
    return error;
  }

  if (!axios.isAxiosError(error)) {
    return new WelmAuthApiError(
      "unknown",
      error instanceof Error ? error.message : "Auth request failed",
    );
  }

  const status = error.response?.status;
  const body = error.response?.data as Record<string, unknown> | undefined;
  const message =
    (typeof body?.error === "string" && body.error) || error.message;
  const details = {
    serverCode: typeof body?.code === "string" ? body.code : undefined,
    retryAfterSeconds:
      typeof body?.retryAfterSeconds === "number"
        ? body.retryAfterSeconds
        : undefined,
    attemptsLeft:
      typeof body?.attemptsLeft === "number" ? body.attemptsLeft : undefined,
  };

  if (details.serverCode) {
    const code =
      status === 401
        ? "unauthorized"
        : status && status < 500
          ? "invalid"
          : "unknown";
    return new WelmAuthApiError(code, message, status, details);
  }

  // No reply at all: the phone is offline or the request timed out. That is
  // not "API not deployed", and the customer should be told to check their
  // connection.
  if (!error.response) {
    return new WelmAuthApiError(
      "network",
      "No internet connection. Check your network and try again.",
    );
  }

  if (
    status === 404 ||
    status === 501 ||
    status === 502 ||
    status === 503
  ) {
    return new WelmAuthApiError(
      "undeployed",
      "WELM auth API is not available on this Tajeer Plus host yet. Deploy /api/welm/auth/* — do not use Supabase from the app.",
      status,
    );
  }

  if (status === 401) {
    return new WelmAuthApiError("unauthorized", message, status);
  }

  if (status === 400 || status === 403 || status === 409) {
    return new WelmAuthApiError("invalid", message, status);
  }

  return new WelmAuthApiError("unknown", message, status);
}

export function mapWelmSessionToAuthUser(session: WelmAuthSession): AuthUser {
  const current = useAuthStore.getState().user;
  return {
    id: session.user.id,
    name: session.user.name,
    firstName:
      session.user.firstName ||
      session.user.name.trim().split(/\s+/)[0] ||
      "User",
    email: session.user.email ?? undefined,
    phone: session.user.phone ?? undefined,
    provider:
      session.provider === "apple" || session.provider === "google"
        ? session.provider
        : current?.id === session.user.id
          ? current.provider
          : undefined,
    emailVerified: session.user.emailVerified,
    avatarUrl: session.user.avatarUrl ?? undefined,
    companyId: session.user.companyId ?? undefined,
    companyName: session.user.companyName ?? undefined,
    customerId: session.user.customerId ?? undefined,
    ...copyLocalProfileFields(current, session.user.id),
    ...(session.user.avatarUrl
      ? { avatarUrl: session.user.avatarUrl }
      : {}),
    ...(session.user.companyId ? { companyId: session.user.companyId } : {}),
    ...(session.user.companyName
      ? { companyName: session.user.companyName }
      : {}),
    ...(session.user.customerId
      ? { customerId: session.user.customerId }
      : {}),
  };
}

export function socialSuccessToRequest(
  credential: SocialAuthSuccess,
): WelmSocialAuthRequest {
  return {
    provider: credential.provider,
    idToken: credential.identityToken,
    accessToken: credential.accessToken,
    refreshToken: credential.refreshToken,
    authorizationCode: credential.authorizationCode,
    fullName: credential.name,
    nonce: credential.nonce,
    email: credential.email,
  };
}

/** POST /api/welm/auth/social */
export async function exchangeSocialAuth(
  body: WelmSocialAuthRequest,
): Promise<WelmAuthSession> {
  assertEnabled();
  try {
    const { data } = await apiClient.post<WelmAuthSession>(SOCIAL_PATH, body);
    if (!data?.accessToken || !data?.user?.id) {
      throw new WelmAuthApiError("unknown", "Invalid social auth response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/** Convenience: native social success → Tajeer session. */
export async function exchangeSocialCredential(
  credential: SocialAuthSuccess,
): Promise<WelmAuthSession> {
  return exchangeSocialAuth(socialSuccessToRequest(credential));
}

/** POST /api/welm/auth/refresh */
export async function refreshWelmSession(
  refreshToken: string,
): Promise<WelmAuthSession> {
  assertEnabled();
  try {
    const { data } = await apiClient.post<WelmAuthSession>(REFRESH_PATH, {
      refreshToken,
    });
    if (!data?.accessToken || !data?.refreshToken) {
      throw new WelmAuthApiError("unknown", "Invalid refresh response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/** POST /api/welm/auth/logout — best-effort; always safe to clear locally after. */
export async function logoutWelmSession(): Promise<void> {
  if (!isAuthEnabled()) {
    return;
  }
  try {
    await apiClient.post(LOGOUT_PATH);
  } catch (error) {
    const mapped = mapAxiosError(error);
    if (
      mapped.code === "undeployed" ||
      mapped.code === "network" ||
      mapped.code === "unauthorized"
    ) {
      return;
    }
    throw mapped;
  }
}

/** GET /api/welm/auth/me */
export async function fetchWelmMe(): Promise<WelmMeResponse> {
  assertEnabled();
  try {
    const { data } = await apiClient.get<WelmMeResponse>(ME_PATH);
    if (!data?.user?.id) {
      throw new WelmAuthApiError("unknown", "Invalid /me response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/** Hosted OAuth start URL (Google) — never points at supabase.co. */
export function getWelmOAuthStartUrl(provider: "google"): string {
  return `${getApiBaseUrl()}/api/welm/auth/oauth/start?provider=${provider}`;
}

const PHONE_START_PATH = "/api/welm/auth/phone/start";
const PHONE_VERIFY_PATH = "/api/welm/auth/phone/verify";
const PHONE_LOGIN_START_PATH = "/api/welm/auth/phone/login/start";
const PHONE_LOGIN_VERIFY_PATH = "/api/welm/auth/phone/login/verify";

/** POST /api/welm/auth/phone/start — never sent to Apple/Google. */
export async function startWelmPhoneOtp(
  phone: string,
): Promise<WelmPhoneStartResponse> {
  assertEnabled();
  try {
    const { data } = await apiClient.post<WelmPhoneStartResponse>(
      PHONE_START_PATH,
      { phone },
    );
    if (!data?.sent || !data.phone) {
      throw new WelmAuthApiError("unknown", "Invalid phone start response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/** POST /api/welm/auth/phone/login/start — signs in by Saudi mobile. No Bearer. */
export async function startWelmPhoneLogin(
  phone: string,
): Promise<WelmPhoneStartResponse> {
  assertEnabled();
  try {
    const { data } = await apiClient.post<WelmPhoneStartResponse>(
      PHONE_LOGIN_START_PATH,
      { phone },
    );
    if (!data?.sent || !data.phone) {
      throw new WelmAuthApiError("unknown", "Invalid phone login response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/** POST /api/welm/auth/phone/login/verify — returns a consumer session. */
export async function verifyWelmPhoneLogin(
  phone: string,
  code: string,
): Promise<WelmAuthSession> {
  assertEnabled();
  try {
    const { data } = await apiClient.post<WelmAuthSession>(
      PHONE_LOGIN_VERIFY_PATH,
      { phone, code },
    );
    if (!data?.accessToken || !data?.user?.id) {
      throw new WelmAuthApiError("unknown", "Invalid phone login response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/** POST /api/welm/auth/phone/verify */
export async function verifyWelmPhoneOtp(
  phone: string,
  code: string,
): Promise<WelmPhoneVerifyResponse> {
  assertEnabled();
  try {
    const { data } = await apiClient.post<WelmPhoneVerifyResponse>(
      PHONE_VERIFY_PATH,
      { phone, code },
    );
    if (!data?.verified) {
      throw new WelmAuthApiError("unknown", "Invalid phone verify response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

const REGISTER_PATH = "/api/welm/auth/register";
const LOGIN_PATH = "/api/welm/auth/login";
const EMAIL_START_PATH = "/api/welm/auth/email/start";
const EMAIL_VERIFY_PATH = "/api/welm/auth/email/verify";

/** POST /api/welm/auth/register — email + password against live Tajeer Plus. */
export async function registerWelmAccount(
  email: string,
  password: string,
): Promise<WelmAuthSession> {
  assertEnabled();
  try {
    const { data } = await apiClient.post<WelmAuthSession>(REGISTER_PATH, {
      email,
      password,
    });
    if (!data?.accessToken || !data?.user?.id) {
      throw new WelmAuthApiError("unknown", "Invalid register response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/** POST /api/welm/auth/login — email + password against live Tajeer Plus. */
export async function loginWelmAccount(
  email: string,
  password: string,
): Promise<WelmAuthSession> {
  assertEnabled();
  try {
    const { data } = await apiClient.post<WelmAuthSession>(LOGIN_PATH, {
      email,
      password,
    });
    if (!data?.accessToken || !data?.user?.id) {
      throw new WelmAuthApiError("unknown", "Invalid login response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/** POST /api/welm/auth/email/start */
export async function startWelmEmailOtp(
  email: string,
): Promise<WelmEmailStartResponse> {
  assertEnabled();
  try {
    const { data } = await apiClient.post<WelmEmailStartResponse>(
      EMAIL_START_PATH,
      { email },
    );
    if (!data?.sent || !data.email) {
      throw new WelmAuthApiError("unknown", "Invalid email start response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/** POST /api/welm/auth/email/verify */
export async function verifyWelmEmailOtp(
  email: string,
  code: string,
): Promise<WelmEmailVerifyResponse> {
  assertEnabled();
  try {
    const { data } = await apiClient.post<WelmEmailVerifyResponse>(
      EMAIL_VERIFY_PATH,
      { email, code },
    );
    if (!data?.verified) {
      throw new WelmAuthApiError("unknown", "Invalid email verify response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

const PASSWORD_FORGOT_PATH = "/api/welm/auth/password/forgot";
const PASSWORD_RESET_PATH = "/api/welm/auth/password/reset";

/** POST /api/welm/auth/password/forgot */
export async function startWelmPasswordReset(
  email: string,
): Promise<WelmPasswordForgotResponse> {
  assertEnabled();
  try {
    const { data } = await apiClient.post<WelmPasswordForgotResponse>(
      PASSWORD_FORGOT_PATH,
      { email },
    );
    if (!data?.sent || !data.email) {
      throw new WelmAuthApiError("unknown", "Invalid password reset response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/** POST /api/welm/auth/password/reset */
export async function completeWelmPasswordReset(
  email: string,
  code: string,
  password: string,
): Promise<WelmPasswordResetResponse> {
  assertEnabled();
  try {
    const { data } = await apiClient.post<WelmPasswordResetResponse>(
      PASSWORD_RESET_PATH,
      { email, code, password },
    );
    if (!data?.reset) {
      throw new WelmAuthApiError("unknown", "Invalid password reset response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

const PASSWORD_CHANGE_PATH = "/api/welm/auth/password/change";
const ACCOUNT_PATH = "/api/welm/auth/account";

/**
 * POST /api/welm/auth/password/change — signed-in password change.
 * Server codes: `invalid_current_password`, `password_too_short`,
 * `no_password` (Apple / Google / phone-only account).
 */
export async function changeWelmPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  assertEnabled();
  try {
    await apiClient.post(PASSWORD_CHANGE_PATH, {
      currentPassword,
      newPassword,
    });
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/**
 * DELETE /api/welm/auth/account — in-app account deletion (App Store 5.1.1(v)).
 * Server code `active_booking` when a rental is still running.
 */
export async function deleteWelmAccount(): Promise<void> {
  assertEnabled();
  try {
    await apiClient.delete(ACCOUNT_PATH);
  } catch (error) {
    throw mapAxiosError(error);
  }
}

const COMPANIES_PATH = "/api/welm/companies";
const PROFILE_PATH = "/api/welm/profile";

export function welmCompanyDisplayName(
  name: string | null | undefined,
  unnamed: string,
): string {
  const trimmed = name?.trim() ?? "";
  return trimmed || unnamed;
}

/** GET /api/welm/companies — operators the consumer may attach to. */
export async function fetchWelmCompanies(): Promise<WelmCompanyOption[]> {
  assertEnabled();
  try {
    const { data } = await apiClient.get<{ companies?: WelmCompanyOption[] }>(
      COMPANIES_PATH,
    );
    return Array.isArray(data?.companies) ? data.companies : [];
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/** PATCH /api/welm/profile — Tajeer Plus customer validations (US-10). */
export async function patchWelmProfile(
  body: WelmProfilePatchRequest,
): Promise<WelmProfilePatchResponse> {
  assertEnabled();
  try {
    const { data } = await apiClient.patch<WelmProfilePatchResponse>(
      PROFILE_PATH,
      body,
    );
    if (!data?.customerId || !data.user?.id) {
      throw new WelmAuthApiError("unknown", "Invalid profile save response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/** Same as `patchWelmProfile`. */
export const saveWelmProfile = patchWelmProfile;

const AVATAR_PATH = "/api/welm/profile/avatar";

/** POST /api/welm/profile/avatar — consumer photo, not staff /api/upload-avatar. */
export async function uploadWelmAvatar(uri: string): Promise<string> {
  assertEnabled();
  const form = new FormData();
  const fileName = uri.split("/").pop() || "avatar.jpg";
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "jpg";
  const mime =
    ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  form.append("file", {
    uri,
    name: fileName.includes(".") ? fileName : `avatar.${ext}`,
    type: mime,
  } as unknown as Blob);

  try {
    const { data } = await apiClient.post<WelmAvatarUploadResponse>(
      AVATAR_PATH,
      form,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 30000,
      },
    );
    if (!data?.url) {
      throw new WelmAuthApiError("unknown", "Invalid avatar upload response");
    }
    return data.url;
  } catch (error) {
    throw mapAxiosError(error);
  }
}

/** PATCH /api/welm/profile — later personal details (no identity fields). */
export async function patchWelmPersonalDetails(
  body: WelmPersonalPatchRequest,
): Promise<WelmProfilePatchResponse> {
  assertEnabled();
  try {
    const { data } = await apiClient.patch<WelmProfilePatchResponse>(
      PROFILE_PATH,
      body,
    );
    if (!data?.user?.id) {
      throw new WelmAuthApiError("unknown", "Invalid profile save response");
    }
    return data;
  } catch (error) {
    throw mapAxiosError(error);
  }
}
