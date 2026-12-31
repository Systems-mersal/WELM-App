import arCommon from "../../../../i18n/ar/common.json";
import enCommon from "../../../../i18n/en/common.json";
import { WelmAuthApiError } from "../../api/types";
import { welmAccountErrorKey } from "../welm-auth-failure";


function serverError(serverCode?: string): WelmAuthApiError {
  return new WelmAuthApiError("invalid", "Forbidden", 403, { serverCode });
}

describe("welmAccountErrorKey", () => {
  it("has its own copy for a Tajeer Plus account that has not joined WELM", () => {
    expect(welmAccountErrorKey(serverError("not_welm_consumer"))).toBe(
      "common:auth.not-welm-consumer",
    );
  });

  it("has its own copy for a password that is changed in Tajeer Plus", () => {
    expect(
      welmAccountErrorKey(serverError("password_managed_in_tajeer_plus")),
    ).toBe("common:auth.password-managed-in-tajeer-plus");
  });

  it("leaves every other error to the screen", () => {
    expect(welmAccountErrorKey(serverError("invalid_code"))).toBeNull();
    expect(welmAccountErrorKey(serverError())).toBeNull();
    expect(welmAccountErrorKey(new Error("offline"))).toBeNull();
  });

  it("has both messages in Arabic and English", () => {
    for (const copy of [enCommon, arCommon]) {
      expect(copy.auth["not-welm-consumer"]).toBeTruthy();
      expect(copy.auth["password-managed-in-tajeer-plus"]).toBeTruthy();
    }
  });
});
