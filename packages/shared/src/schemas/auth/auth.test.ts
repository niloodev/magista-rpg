import { describe, expect, it } from "vitest";

import {
  changePasswordInputSchema,
  forgotPasswordInputSchema,
  resetPasswordInputSchema,
} from "./auth.schemas";

describe("auth schemas", () => {
  it("normalizes emails and refuses malformed ones", () => {
    expect(forgotPasswordInputSchema.parse({ email: "  Lyra@Mesa.COM " })).toEqual({
      email: "lyra@mesa.com",
    });
    for (const email of ["lyra", "a@b", "a b@mesa.com", "", null])
      expect(forgotPasswordInputSchema.safeParse({ email }).success).toBe(false);
  });

  it("accepts only well-formed tokens and long enough passwords on a reset", () => {
    const token = "a".repeat(43);
    const parse = (input: unknown) => resetPasswordInputSchema.safeParse(input).success;
    expect(parse({ token, newPassword: "nova-senha-1" })).toBe(true);
    expect(parse({ token, newPassword: "curta" })).toBe(false);
    expect(parse({ token: "a".repeat(42), newPassword: "nova-senha-1" })).toBe(false);
    expect(parse({ token: `${"a".repeat(42)}/`, newPassword: "nova-senha-1" })).toBe(false);
  });

  it("accepts a new password with the minimum length, different from the current one", () => {
    expect(
      changePasswordInputSchema.safeParse({
        currentPassword: "antiga",
        newPassword: "nova-senha-1",
      }).success,
    ).toBe(true);
  });

  it("refuses short or unchanged new passwords", () => {
    expect(
      changePasswordInputSchema.safeParse({ currentPassword: "antiga", newPassword: "curta" })
        .success,
    ).toBe(false);
    expect(
      changePasswordInputSchema.safeParse({
        currentPassword: "mesma-senha-1",
        newPassword: "mesma-senha-1",
      }).success,
    ).toBe(false);
  });
});
