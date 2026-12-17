import { createAccountInputSchema, type ICreateAccountInput } from "@magista/shared";

import { ACCOUNT_FIELD_ERRORS } from "./AccountsDialog.constants";
import type { AccountField, AccountFieldErrors } from "./AccountsDialog.types";

const FIELDS: AccountField[] = ["login", "email", "password"];

/**
 * Checks the new account with the server schema and returns the message of each invalid field.
 */
export function validateNewAccount(input: ICreateAccountInput): AccountFieldErrors {
  const issues = createAccountInputSchema.safeParse(input).error?.issues ?? [];
  return Object.fromEntries(
    FIELDS.filter((field) => issues.some((issue) => issue.path[0] === field)).map((field) => [
      field,
      ACCOUNT_FIELD_ERRORS[field],
    ]),
  );
}

/**
 * First invalid field in screen order (to move the focus there).
 */
export function firstInvalidAccountField(errors: AccountFieldErrors): AccountField | null {
  return FIELDS.find((field) => errors[field]) ?? null;
}
