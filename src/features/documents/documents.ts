import type { AuthUser } from "../../stores/auth-store";

export type WelmDocumentType = "driving_license" | "national_id" | "passport";

/** `unverified` = details the customer entered that staff have not reviewed. */
export type WelmDocumentStatus =
  | "verified"
  | "pending"
  | "rejected"
  | "unverified";

export type WelmDocument = {
  type: WelmDocumentType;
  number: string | null;
  /** ISO date (YYYY-MM-DD) or null when the document has no expiry on file. */
  expiryDate: string | null;
  status: WelmDocumentStatus;
  /** ISO timestamp of the last uploaded image, when there is one. */
  uploadedAt: string | null;
  fileUrl: string | null;
};

export type DocumentExpiryState = "expired" | "expiring" | "valid" | "unknown";

/** Same window as the Tajeer license-reminder push. */
export const DOCUMENT_EXPIRY_WARNING_DAYS = 30;

const DAY_MS = 86_400_000;

function parseDateOnly(value: string | null | undefined): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value?.trim() ?? "");
  if (!match) {
    return null;
  }
  const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(time) ? time : null;
}

/** Whole days until the document expires; negative once it has. */
export function daysUntilExpiry(
  expiryDate: string | null | undefined,
  now: Date = new Date(),
): number | null {
  const expiry = parseDateOnly(expiryDate);
  if (expiry == null) {
    return null;
  }
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((expiry - today) / DAY_MS);
}

export function documentExpiryState(
  expiryDate: string | null | undefined,
  now: Date = new Date(),
): DocumentExpiryState {
  const days = daysUntilExpiry(expiryDate, now);
  if (days == null) {
    return "unknown";
  }
  if (days < 0) {
    return "expired";
  }
  return days <= DOCUMENT_EXPIRY_WARNING_DAYS ? "expiring" : "valid";
}

/** `****2948` — never show a full ID number on screen. */
export function maskDocumentNumber(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) {
    return "";
  }
  return trimmed.length <= 4 ? "****" : `****${trimmed.slice(-4)}`;
}

/**
 * Documents known from the profile saved on this device. Used while Tajeer
 * Plus has no documents endpoint; nothing here is marked verified.
 */
export function documentsFromProfile(
  user: Pick<
    AuthUser,
    "nationalId" | "idDocumentType" | "licenseNumber" | "licenseExpiry"
  > | null,
): WelmDocument[] {
  if (!user) {
    return [];
  }
  const documents: WelmDocument[] = [];
  const idNumber = user.nationalId?.trim();
  if (idNumber) {
    documents.push({
      type: user.idDocumentType === "visitor" ? "passport" : "national_id",
      number: idNumber,
      expiryDate: null,
      status: "unverified",
      uploadedAt: null,
      fileUrl: null,
    });
  }
  const licenseNumber = user.licenseNumber?.trim();
  if (licenseNumber) {
    documents.push({
      type: "driving_license",
      number: licenseNumber,
      expiryDate: user.licenseExpiry?.trim() || null,
      status: "unverified",
      uploadedAt: null,
      fileUrl: null,
    });
  }
  return documents;
}
