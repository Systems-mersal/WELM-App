import { QueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";

/** Retrying a 4xx only delays the error screen; retry network and 5xx. */
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) {
    return false;
  }
  if (isAxiosError(error)) {
    const status = error.response?.status;
    if (status != null && status >= 400 && status < 500) {
      return false;
    }
  }
  return true;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 1000 * 60, retry: shouldRetry },
  },
});
