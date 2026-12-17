import type { IAccount } from "@magista/shared";

import type { Account, Prisma } from "@/generated/prisma/client";

import type { IAccountContact } from "./account.types";

/**
 * Normalizes a login so lookups ignore case and surrounding spaces.
 */
export function toLoginKey(login: string): string {
  return login.trim().toLocaleLowerCase("pt-BR");
}

/**
 * Maps a database account row to the public account DTO.
 */
export function toAccount(row: Account): IAccount {
  return { id: row.id, login: row.login, role: row.role };
}

/**
 * Maps a database account row to the account plus its email (never sent to other accounts).
 */
export function toContact(row: Account): IAccountContact {
  return { account: toAccount(row), email: row.email, verified: row.emailVerifiedAt !== null };
}

/**
 * True for the database error raised when a unique column (the login or the email) already has the value.
 */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

/**
 * Kills the links an intruder may have asked for before the password changed: every reset link and any pending
 * change to another email. The first confirmation of the account's own email keeps working.
 */
export async function revokeAccountLinks(
  transaction: Prisma.TransactionClient,
  { id, email }: Pick<Account, "id" | "email">,
): Promise<void> {
  await transaction.accountToken.deleteMany({
    where: {
      accountId: id,
      OR: [{ kind: "PASSWORD_RESET" }, { kind: "EMAIL_CONFIRM", email: { not: email ?? "" } }],
    },
  });
}
