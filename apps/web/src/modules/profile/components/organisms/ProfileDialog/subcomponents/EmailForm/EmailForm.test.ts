import { describe, expect, it } from "vitest";

import { EMAIL_FIELD_ERRORS, EMAIL_FORM_COPY } from "./EmailForm.constants";
import { emailRows, validateEmailChange } from "./EmailForm.utils";

describe("email form", () => {
  it("requires a valid email and the password", () => {
    expect(validateEmailChange("lyra@mesa.com", "senha")).toEqual({});
    expect(validateEmailChange("lyra", "")).toEqual(EMAIL_FIELD_ERRORS);
  });

  it("lists the current email and the one waiting for confirmation", () => {
    expect(emailRows({ email: null, verified: false, pendingEmail: null })).toEqual([]);
    expect(emailRows({ email: "a@mesa.com", verified: true, pendingEmail: "b@mesa.com" })).toEqual([
      { address: "a@mesa.com", label: EMAIL_FORM_COPY.verified, confirmed: true },
      { address: "b@mesa.com", label: EMAIL_FORM_COPY.pending, confirmed: false },
    ]);
    expect(emailRows({ email: "a@mesa.com", verified: false, pendingEmail: null })).toEqual([
      { address: "a@mesa.com", label: EMAIL_FORM_COPY.unverified, confirmed: false },
    ]);
  });
});
