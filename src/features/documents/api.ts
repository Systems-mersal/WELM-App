import { apiClient } from "../../lib/api-client";
import { isEndpointMissing } from "../../lib/api-error";
import type {
  WelmDocument,
  WelmDocumentStatus,
  WelmDocumentType,
} from "./documents";

const DOCUMENTS_PATH = "/api/welm/profile/documents";

const TYPES: WelmDocumentType[] = ["driving_license", "national_id", "passport"];
const STATUSES: WelmDocumentStatus[] = [
  "verified",
  "pending",
  "rejected",
  "unverified",
];

function normalize(raw: Partial<WelmDocument> | null | undefined): WelmDocument | null {
  if (!raw || !TYPES.includes(raw.type as WelmDocumentType)) {
    return null;
  }
  return {
    type: raw.type as WelmDocumentType,
    number: typeof raw.number === "string" ? raw.number : null,
    expiryDate: typeof raw.expiryDate === "string" ? raw.expiryDate : null,
    status: STATUSES.includes(raw.status as WelmDocumentStatus)
      ? (raw.status as WelmDocumentStatus)
      : "unverified",
    uploadedAt: typeof raw.uploadedAt === "string" ? raw.uploadedAt : null,
    fileUrl: typeof raw.fileUrl === "string" ? raw.fileUrl : null,
  };
}

/**
 * GET /api/welm/profile/documents — the customer's license / ID / passport
 * as stored on the Tajeer customer row. `null` when the server does not
 * serve the route yet (the screen then shows the profile saved on device).
 */
export async function fetchWelmDocuments(): Promise<WelmDocument[] | null> {
  try {
    const { data } = await apiClient.get<{ documents?: Partial<WelmDocument>[] }>(
      DOCUMENTS_PATH,
    );
    return (data?.documents ?? [])
      .map(normalize)
      .filter((doc): doc is WelmDocument => doc !== null);
  } catch (error) {
    if (isEndpointMissing(error)) {
      return null;
    }
    throw error;
  }
}

/** POST /api/welm/profile/documents — multipart `{ type, file }`. */
export async function uploadWelmDocument(
  type: WelmDocumentType,
  uri: string,
): Promise<WelmDocument | null> {
  const form = new FormData();
  const fileName = uri.split("/").pop() || "document.jpg";
  const ext = fileName.includes(".")
    ? (fileName.split(".").pop()?.toLowerCase() ?? "jpg")
    : "jpg";
  const mime =
    ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  form.append("type", type);
  form.append("file", {
    uri,
    name: fileName.includes(".") ? fileName : `document.${ext}`,
    type: mime,
  } as unknown as Blob);

  const { data } = await apiClient.post<{ document?: Partial<WelmDocument> }>(
    DOCUMENTS_PATH,
    form,
    {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60000,
    },
  );
  return normalize(data?.document);
}
