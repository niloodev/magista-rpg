import { describe, expect, it } from "vitest";

import { RESET_PASSWORD_ERRORS } from "./ResetPasswordPanel.constants";
import { validateNewPassword } from "./ResetPasswordPanel.utils";

describe("reset password form", () => {
  it("requires the minimum length and a matching confirmation", () => {
    expect(validateNewPassword("nova-senha-1", "nova-senha-1")).toEqual({});
    expect(validateNewPassword("curta", "outra")).toEqual({
      next: RESET_PASSWORD_ERRORS.tooShort,
      confirm: RESET_PASSWORD_ERRORS.mismatch,
    });
  });
});
