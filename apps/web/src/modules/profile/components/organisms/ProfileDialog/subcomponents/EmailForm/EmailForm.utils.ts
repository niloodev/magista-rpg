import { emailSchema, type IAccountEmail } from "@magista/shared";

import { EMAIL_FIELD_ERRORS, EMAIL_FORM_COPY } from "./EmailForm.constants";
import type { EmailErrors, IEmailRow } from "./EmailForm.types";

/**
 * Checks the email form before calling the API (same email rule as the server).
 */
export function validateEmailChange(email: string, password: string): EmailErrors {
  const errors: EmailErrors = {};
  if (!emailSchema.safeParse(email).success) errors.email = EMAIL_FIELD_ERRORS.email;
  if (!password) errors.password = EMAIL_FIELD_ERRORS.password;
  return errors;
}

/**
 * Addresses to show: the one on the account and, when it is being replaced, the one waiting for confirmation.
 */
export function emailRows({ email, verified, pendingEmail }: IAccountEmail): IEmailRow[] {
  const rows: IEmailRow[] = [];
  if (email)
    rows.push({
      address: email,
      label: verified ? EMAIL_FORM_COPY.verified : EMAIL_FORM_COPY.unverified,
      confirmed: verified,
    });
  if (pendingEmail)
    rows.push({ address: pendingEmail, label: EMAIL_FORM_COPY.pending, confirmed: false });
  return rows;
}
