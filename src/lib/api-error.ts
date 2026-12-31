import { isAxiosError } from "axios";

/**
 * True when Tajeer Plus does not serve this route yet (older deployment).
 * Callers use it to hide an optional feature instead of showing an error.
 */
export function isEndpointMissing(error: unknown): boolean {
  if (!isAxiosError(error)) {
    return false;
  }
  const status = error.response?.status;
  return status === 404 || status === 405 || status === 501;
}

/** True when the request never reached the server (offline, DNS, timeout). */
export function isNetworkError(error: unknown): boolean {
  return isAxiosError(error) && !error.response;
}

/** `error` text from a Tajeer Plus JSON error body, when there is one. */
export function apiErrorMessage(error: unknown): string | undefined {
  if (!isAxiosError(error)) {
    return undefined;
  }
  const body = error.response?.data as { error?: unknown } | undefined;
  return typeof body?.error === "string" && body.error.trim()
    ? body.error.trim()
    : undefined;
}

/** Machine-readable `code` from a Tajeer Plus JSON error body. */
export function apiErrorCode(error: unknown): string | undefined {
  if (!isAxiosError(error)) {
    return undefined;
  }
  const body = error.response?.data as { code?: unknown } | undefined;
  return typeof body?.code === "string" ? body.code : undefined;
}
