import { apiClient } from "../../../lib/api-client";

/**
 * Identity uniqueness (national / resident / GCC ID, license, passport).
 * Same rule as Tajeer `POST /api/customers/check-uniqueness`, served to the
 * consumer app as `POST /api/welm/profile/check-uniqueness` (Bearer).
 */
export type IdentityUniquenessField =
  | "national_id_number"
  | "resident_id_number"
  | "gcc_id_number"
  | "license_number"
  | "passport_number";

type CheckUniquenessResponse = {
  isUnique?: boolean;
  message?: string | null;
};

const CHECK_UNIQUENESS_PATH = "/api/welm/profile/check-uniqueness";

/**
 * Resolves `false` only when Tajeer confirms another customer already holds
 * the value. A failed check (offline, route not deployed) resolves `true`:
 * this is an early hint under the field, and `PATCH /api/welm/profile`
 * still rejects a duplicate when the form is saved.
 */
export async function checkIdentityUniqueness(
  field: IdentityUniquenessField,
  value: string,
): Promise<boolean> {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  try {
    const { data } = await apiClient.post<CheckUniquenessResponse>(
      CHECK_UNIQUENESS_PATH,
      { field, value: trimmed },
    );
    return data?.isUnique !== false;
  } catch {
    return true;
  }
}

export function uniquenessFieldForIdType(
  idType: "national" | "resident" | "gcc" | "visitor",
): IdentityUniquenessField {
  if (idType === "resident") {
    return "resident_id_number";
  }
  if (idType === "gcc") {
    return "gcc_id_number";
  }
  if (idType === "visitor") {
    return "passport_number";
  }
  return "national_id_number";
}
