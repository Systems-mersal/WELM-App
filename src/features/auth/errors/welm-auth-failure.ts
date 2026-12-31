import { Alert } from "react-native";

import i18n from "../../../i18n";
import { WelmAuthApiError } from "../api/types";

export type WelmAuthFailurePayload = {
  error: unknown;
  message: string;
  title?: string;
};

type WelmAuthFailureHandler = (payload: WelmAuthFailurePayload) => void;

/**
 * Default Alert for Login / OTP / Link Mobile.
 * Create Account shows an inline banner via local state instead.
 * Do not invoke on native cancel (API was never called).
 */
const defaultHandler: WelmAuthFailureHandler = ({ title, message }) => {
  if (title) {
    Alert.alert(title, message);
    return;
  }
  Alert.alert(message);
};

let handler: WelmAuthFailureHandler = defaultHandler;

export function setWelmAuthFailureHandler(
  next: WelmAuthFailureHandler | null,
): void {
  handler = next ?? defaultHandler;
}

/**
 * Server codes about the kind of account, and the copy for each.
 *
 * One login can be a Tajeer Plus staff account and a WELM customer. The server
 * answers `not_welm_consumer` (403) when a Tajeer Plus account has not signed
 * up in WELM yet, and `password_managed_in_tajeer_plus` (403) when the password
 * of such a shared login is changed from WELM.
 */
const WELM_ACCOUNT_ERROR_KEYS: Record<string, string> = {
  not_welm_consumer: "common:auth.not-welm-consumer",
  password_managed_in_tajeer_plus:
    "common:auth.password-managed-in-tajeer-plus",
};

/** i18n key for an account-kind error, or null for any other error. */
export function welmAccountErrorKey(error: unknown): string | null {
  if (!(error instanceof WelmAuthApiError) || !error.serverCode) {
    return null;
  }
  return WELM_ACCOUNT_ERROR_KEYS[error.serverCode] ?? null;
}

export function welmAuthUserMessage(
  error: unknown,
  copy: { unavailable: string; fallback: string },
): string {
  if (error instanceof WelmAuthApiError) {
    if (error.code === "network") {
      return i18n.t("common:offline.message");
    }
    if (error.code === "undeployed" || error.code === "disabled") {
      return copy.unavailable;
    }
    return error.message || copy.fallback;
  }
  return copy.fallback;
}

/** Login / OTP / Link Mobile — API failures only. Do not call on ERR_REQUEST_CANCELED. */
export function reportWelmAuthFailure(
  error: unknown,
  message: string,
  title?: string,
): void {
  handler({ error, message, title });
}
