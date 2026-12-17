import type { IAccount } from "@magista/shared";

import type { AccountTokenKind } from "@/generated/prisma/client";

export interface IIssueTokenInput {
  accountId: string;
  kind: AccountTokenKind;
  tokenHash: string;
  email: string;
  expiresAt: Date;
}

export interface IConfirmedEmail {
  account: IAccount;
  email: string;
  /** The confirmed email that was replaced, or null when there was none. */
  previousEmail: string | null;
}

export interface IAccountTokenModels {
  /** Stores the only live token of that kind for the account: an earlier one stops working. */
  issue: (input: IIssueTokenInput) => Promise<void>;
  /** Email waiting for confirmation (kept after the link expires, so it can be sent again). */
  findPendingEmail: (accountId: string) => Promise<string | null>;
  isLive: (tokenHash: string, kind: AccountTokenKind) => Promise<boolean>;
  /** Uses the token once and confirms its email; "taken" when another account got the email meanwhile. */
  consumeEmailConfirm: (tokenHash: string) => Promise<IConfirmedEmail | "taken" | null>;
  /** Uses the token once, stores the new password and revokes every session and the other links.
   * Null also when its email is no longer the confirmed one. */
  consumePasswordReset: (
    tokenHash: string,
    passwordHash: string,
  ) => Promise<{ account: IAccount; email: string } | null>;
}
