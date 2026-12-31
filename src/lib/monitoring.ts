import * as Sentry from "@sentry/react-native";

let started = false;

/**
 * Crash and error reporting. Off until `EXPO_PUBLIC_SENTRY_DSN` is set, and
 * never on in development builds, so local runs send nothing.
 */
export function initMonitoring(): void {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
  if (started || !dsn || __DEV__) {
    return;
  }
  try {
    Sentry.init({
      dsn,
      environment: process.env.EXPO_PUBLIC_APP_ENV?.trim() || "production",
      // Names, emails, phones and ID numbers must not leave the device.
      sendDefaultPii: false,
      tracesSampleRate: 0.1,
    });
    started = true;
  } catch {
    // Reporting must never stop the app from starting.
  }
}

/** Tie reports to the account id only (no name, email or phone). */
export function setMonitoringUser(userId: string | null): void {
  if (!started) {
    return;
  }
  Sentry.setUser(userId ? { id: userId } : null);
}

export function captureError(
  error: unknown,
  context?: Record<string, string | number | boolean | null | undefined>,
): void {
  if (__DEV__) {
    console.warn("[welm/error]", error, context ?? "");
  }
  if (!started) {
    return;
  }
  Sentry.captureException(error, context ? { extra: context } : undefined);
}

export function addMonitoringBreadcrumb(
  category: string,
  message: string,
  data?: Record<string, unknown>,
): void {
  if (!started) {
    return;
  }
  Sentry.addBreadcrumb({ category, message, data, level: "info" });
}
