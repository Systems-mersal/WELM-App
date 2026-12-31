import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useAuthStore } from "../../stores/auth-store";
import { fetchWelmDocuments } from "./api";
import { documentsFromProfile, type WelmDocument } from "./documents";

export const WELM_DOCUMENTS_QUERY_KEY = ["welm", "documents"] as const;

/**
 * The customer's documents. Server data wins; the profile saved on this
 * device fills in while the server has no documents route.
 */
export function useWelmDocuments() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  const query = useQuery({
    queryKey: [...WELM_DOCUMENTS_QUERY_KEY, user?.id ?? null],
    enabled: Boolean(accessToken),
    queryFn: fetchWelmDocuments,
  });

  const fromProfile = useMemo(() => documentsFromProfile(user), [user]);
  const fromServer = query.data;
  const documents: WelmDocument[] = fromServer ?? fromProfile;

  return {
    documents,
    /** false while only the on-device profile is available. */
    isServerData: Array.isArray(fromServer),
    isLoading: query.isPending && fromProfile.length === 0,
    isError: query.isError && fromProfile.length === 0,
    refetch: query.refetch,
  };
}
