import {
  daysUntilExpiry,
  documentExpiryState,
  documentsFromProfile,
  maskDocumentNumber,
} from "../documents";

const NOW = new Date(2026, 11, 19);

describe("document expiry", () => {
  it("counts whole days to the expiry date", () => {
    expect(daysUntilExpiry("2026-12-19", NOW)).toBe(0);
    expect(daysUntilExpiry("2026-12-29", NOW)).toBe(10);
    expect(daysUntilExpiry("2026-12-18", NOW)).toBe(-1);
    expect(daysUntilExpiry("", NOW)).toBeNull();
    expect(daysUntilExpiry("soon", NOW)).toBeNull();
  });

  it("warns inside the 30-day reminder window", () => {
    expect(documentExpiryState("2026-12-18", NOW)).toBe("expired");
    expect(documentExpiryState("2027-01-18", NOW)).toBe("expiring");
    expect(documentExpiryState("2027-01-19", NOW)).toBe("valid");
    expect(documentExpiryState(null, NOW)).toBe("unknown");
  });
});

describe("maskDocumentNumber", () => {
  it("keeps only the last four characters", () => {
    expect(maskDocumentNumber("1098762948")).toBe("****2948");
    expect(maskDocumentNumber("123")).toBe("****");
    expect(maskDocumentNumber(null)).toBe("");
  });
});

describe("documentsFromProfile", () => {
  it("lists the ID and license saved on the device, unverified", () => {
    expect(
      documentsFromProfile({
        nationalId: "1098762948",
        idDocumentType: "national",
        licenseNumber: "55512345",
        licenseExpiry: "2027-06-01",
      }),
    ).toEqual([
      {
        type: "national_id",
        number: "1098762948",
        expiryDate: null,
        status: "unverified",
        uploadedAt: null,
        fileUrl: null,
      },
      {
        type: "driving_license",
        number: "55512345",
        expiryDate: "2027-06-01",
        status: "unverified",
        uploadedAt: null,
        fileUrl: null,
      },
    ]);
  });

  it("treats a visitor's ID as a passport", () => {
    expect(
      documentsFromProfile({ nationalId: "P123", idDocumentType: "visitor" })[0]
        ?.type,
    ).toBe("passport");
  });

  it("is empty before the profile is completed", () => {
    expect(documentsFromProfile(null)).toEqual([]);
    expect(documentsFromProfile({})).toEqual([]);
  });
});
