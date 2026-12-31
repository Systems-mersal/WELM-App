import { apiClient } from "../../../../lib/api-client";
import { checkIdentityUniqueness, uniquenessFieldForIdType } from "../uniqueness";

jest.mock("../../../../lib/api-client", () => ({
  apiClient: { post: jest.fn() },
}));

const mockedPost = apiClient.post as jest.Mock;

describe("checkIdentityUniqueness", () => {
  beforeEach(() => mockedPost.mockReset());

  it("asks Tajeer with the trimmed value", async () => {
    mockedPost.mockResolvedValueOnce({ data: { isUnique: true } });
    await expect(
      checkIdentityUniqueness("national_id_number", " 1098762948 "),
    ).resolves.toBe(true);
    expect(mockedPost).toHaveBeenCalledWith(
      "/api/welm/profile/check-uniqueness",
      { field: "national_id_number", value: "1098762948" },
    );
  });

  it("reports a duplicate", async () => {
    mockedPost.mockResolvedValueOnce({
      data: { isUnique: false, message: "exists" },
    });
    await expect(
      checkIdentityUniqueness("license_number", "55512345"),
    ).resolves.toBe(false);
  });

  it("does not call the server for an empty value", async () => {
    await expect(checkIdentityUniqueness("license_number", "  ")).resolves.toBe(true);
    expect(mockedPost).not.toHaveBeenCalled();
  });

  it("does not block the form when the check itself fails", async () => {
    mockedPost.mockRejectedValueOnce(new Error("offline"));
    await expect(
      checkIdentityUniqueness("passport_number", "P123"),
    ).resolves.toBe(true);
  });
});

describe("uniquenessFieldForIdType", () => {
  it("maps each ID type to its Tajeer column", () => {
    expect(uniquenessFieldForIdType("national")).toBe("national_id_number");
    expect(uniquenessFieldForIdType("resident")).toBe("resident_id_number");
    expect(uniquenessFieldForIdType("gcc")).toBe("gcc_id_number");
    expect(uniquenessFieldForIdType("visitor")).toBe("passport_number");
  });
});
