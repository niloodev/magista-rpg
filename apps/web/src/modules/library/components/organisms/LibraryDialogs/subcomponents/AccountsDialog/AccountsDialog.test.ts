import { describe, expect, it } from "vitest";

import { ACCOUNT_FIELD_ERRORS } from "./AccountsDialog.constants";
import { firstInvalidAccountField, validateNewAccount } from "./AccountsDialog.utils";

describe("new account form", () => {
  it("accepts a login and an email, with or without a password", () => {
    expect(validateNewAccount({ login: "Lyra", email: "lyra@mesa.com" })).toEqual({});
  });

  it("flags each invalid field and points to the first one", () => {
    const errors = validateNewAccount({ login: "Lyra", email: "lyra", password: "curta" });
    expect(errors).toEqual({
      email: ACCOUNT_FIELD_ERRORS.email,
      password: ACCOUNT_FIELD_ERRORS.password,
    });
    expect(firstInvalidAccountField(errors)).toBe("email");
    expect(firstInvalidAccountField({})).toBeNull();
  });
});
