import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

import type { WelmAuthSession } from "../features/auth/api/types";
import {
  copyLocalProfileFields,
  useAuthStore,
  type AuthUser,
} from "../stores/auth-store";
import { useNetworkStore } from "../stores/network-store";
import { getApiBaseUrl } from "./api-base-url";

function isWelmAuthRoute(url: string | undefined): boolean {
  return typeof url === "string" && url.includes("/api/welm/");
}

function isRefreshRequest(url: string | undefined): boolean {
  return typeof url === "string" && url.includes("/api/welm/auth/refresh");
}

function toAuthUser(session: WelmAuthSession): AuthUser {
  const current = useAuthStore.getState().user;
  return {
    id: session.user.id,
    name: session.user.name,
    firstName: session.user.firstName,
    email: session.user.email ?? undefined,
    phone: session.user.phone ?? undefined,
    avatarUrl: session.user.avatarUrl ?? undefined,
    companyId: session.user.companyId ?? undefined,
    companyName: session.user.companyName ?? undefined,
    provider:
      session.provider === "apple" || session.provider === "google"
        ? session.provider
        : current?.id === session.user.id
          ? current.provider
          : undefined,
    ...copyLocalProfileFields(current, session.user.id),
  };
}

/**
 * HTTP client for Tajeer Plus (`EXPO_PUBLIC_API_URL`).
 * Auth is Bearer from the WELM session store — not Supabase.
 *
 * Resolve `baseURL` on every request so `__DEV__` localhost→Metro-host
 * rewriting works on physical devices (module-load timing otherwise sticks
 * on `http://localhost:3000` → ERR_NETWORK on a real iPhone).
 */
export const apiClient = axios.create({
  timeout: 15000,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  config.baseURL = getApiBaseUrl();
  const accessToken = useAuthStore.getState().accessToken;
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (__DEV__) {
    console.log(
      `[welm/http] → ${(config.method ?? "get").toUpperCase()} ${config.baseURL}${config.url ?? ""}`,
    );
  }
  return config;
});

let sessionExpiredHandler: (() => void) | null = null;

/**
 * Called once after a refresh fails and the local session is cleared, so the
 * UI can return to Login. Not called on a normal sign-out.
 */
export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

let refreshInFlight: Promise<boolean> | null = null;
let droppingSession = false;

async function dropSessionAfterFailedRefresh(): Promise<void> {
  if (droppingSession) {
    useAuthStore.getState().clearSession();
    return;
  }
  droppingSession = true;
  try {
    const { unregisterWelmPushToken } = await import(
      "../features/notifications/register"
    );
    await unregisterWelmPushToken();
  } catch {
    // Session still has to clear locally.
  } finally {
    useAuthStore.getState().clearSession();
    droppingSession = false;
    sessionExpiredHandler?.();
  }
}

/** Bare POST so refresh never re-enters the 401 interceptor / circular helpers. */
async function tryRefreshSession(): Promise<boolean> {
  const refreshToken = useAuthStore.getState().refreshToken;
  if (!refreshToken) {
    return false;
  }

  try {
    const baseURL = apiClient.defaults.baseURL ?? getApiBaseUrl();
    const { data } = await axios.post<WelmAuthSession>(
      `${baseURL.replace(/\/$/, "")}/api/welm/auth/refresh`,
      { refreshToken },
      {
        timeout: 15000,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
      },
    );

    if (!data?.accessToken || !data?.refreshToken) {
      return false;
    }

    useAuthStore
      .getState()
      .setSession(data.accessToken, toAuthUser(data), data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

function welmHttpOutcome(url: string | undefined, data: unknown): string {
  if (!url?.includes("/api/welm/auth/social")) {
    return "";
  }
  if (!data || typeof data !== "object" || !("isNew" in data)) {
    return "";
  }
  return (data as { isNew?: boolean }).isNew
    ? " SIGNUP → Link Mobile"
    : " SIGN IN → Account Exists";
}

apiClient.interceptors.response.use(
  (response) => {
    useNetworkStore.getState().setOffline(false);
    if (__DEV__) {
      console.log(
        `[welm/http] ← ${response.status} ${response.config.url ?? ""}${welmHttpOutcome(response.config.url, response.data)}`,
      );
    }
    return response;
  },
  async (error: AxiosError) => {
    if (__DEV__) {
      const errBody = error.response?.data as { error?: string } | undefined;
      console.warn(
        `[welm/http] ← ${error.response?.status ?? error.code} ${error.config?.baseURL ?? ""}${error.config?.url ?? ""}`,
        errBody?.error ?? error.message,
      );
    }
    // A reply of any status means Tajeer Plus was reached. No reply (and not
    // a request we cancelled ourselves) means the phone is offline.
    if (error.response) {
      useNetworkStore.getState().setOffline(false);
    } else if (!axios.isCancel(error)) {
      useNetworkStore.getState().setOffline(true);
    }

    const status = error.response?.status;
    const config = error.config as
      | (InternalAxiosRequestConfig & { _welmRetry?: boolean })
      | undefined;
    const requestUrl = `${config?.baseURL ?? ""}${config?.url ?? ""}`;

    if (
      status === 401 &&
      isWelmAuthRoute(requestUrl) &&
      !isRefreshRequest(requestUrl) &&
      !requestUrl.includes("/api/welm/auth/social") &&
      config &&
      !config._welmRetry
    ) {
      if (!refreshInFlight) {
        refreshInFlight = tryRefreshSession().finally(() => {
          refreshInFlight = null;
        });
      }

      const refreshed = await refreshInFlight;
      if (refreshed) {
        config._welmRetry = true;
        const accessToken = useAuthStore.getState().accessToken;
        if (accessToken) {
          config.headers.Authorization = `Bearer ${accessToken}`;
        }
        return apiClient.request(config);
      }

      await dropSessionAfterFailedRefresh();
    }

    // The server no longer accepts this session as a WELM customer (the WELM
    // account was deleted, or the token is not a WELM one). Refreshing cannot
    // fix that, so sign out. Sign-in and sign-up calls carry no token and are
    // left to their screens.
    const serverCode = (error.response?.data as { code?: unknown } | undefined)
      ?.code;
    if (
      status === 403 &&
      serverCode === "not_welm_consumer" &&
      Boolean(config?.headers?.Authorization)
    ) {
      await dropSessionAfterFailedRefresh();
    }

    return Promise.reject(error);
  },
);
