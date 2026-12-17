import { isUniqueViolation, revokeAccountLinks, toAccount } from "@/core/models/account";
import { getDatabase } from "@/core/services/database";
import type { AccountTokenKind, Prisma } from "@/generated/prisma/client";

import type { IAccountTokenModels } from "./accountToken.types";

/**
 * Deletes a live token and returns it; null when missing, expired or already used (two requests with the same
 * token race for the delete and only one wins).
 */
async function consume(
  transaction: Prisma.TransactionClient,
  tokenHash: string,
  kind: AccountTokenKind,
) {
  const token = await transaction.accountToken.findUnique({
    where: { tokenHash },
    include: { account: true },
  });
  if (!token) return null;
  const { count } = await transaction.accountToken.deleteMany({
    where: { tokenHash, kind, expiresAt: { gt: new Date() } },
  });
  return count === 1 ? token : null;
}

const issue: IAccountTokenModels["issue"] = async ({ accountId, kind, ...token }) => {
  await getDatabase().accountToken.upsert({
    where: { accountId_kind: { accountId, kind } },
    create: { accountId, kind, ...token },
    update: { ...token, createdAt: new Date() },
  });
};

const findPendingEmail: IAccountTokenModels["findPendingEmail"] = async (accountId) => {
  const token = await getDatabase().accountToken.findUnique({
    where: { accountId_kind: { accountId, kind: "EMAIL_CONFIRM" } },
  });
  return token?.email ?? null;
};

const isLive: IAccountTokenModels["isLive"] = async (tokenHash, kind) =>
  (await getDatabase().accountToken.count({
    where: { tokenHash, kind, expiresAt: { gt: new Date() } },
  })) > 0;

const consumeEmailConfirm: IAccountTokenModels["consumeEmailConfirm"] = async (tokenHash) => {
  try {
    return await getDatabase().$transaction(async (transaction) => {
      const token = await consume(transaction, tokenHash, "EMAIL_CONFIRM");
      if (!token) return null;
      const { account, email } = token;
      await transaction.account.update({
        where: { id: account.id },
        data: {
          email,
          emailVerifiedAt: new Date(),
          tokens: { deleteMany: { kind: "PASSWORD_RESET" } },
        },
      });
      const replaced = account.emailVerifiedAt !== null && account.email !== email;
      return {
        account: toAccount(account),
        email,
        previousEmail: replaced ? account.email : null,
      };
    });
  } catch (error) {
    if (isUniqueViolation(error)) return "taken";
    throw error;
  }
};

const consumePasswordReset: IAccountTokenModels["consumePasswordReset"] = (
  tokenHash,
  passwordHash,
) =>
  getDatabase().$transaction(async (transaction) => {
    const token = await consume(transaction, tokenHash, "PASSWORD_RESET");
    if (!token) return null;
    const { email, emailVerifiedAt } = token.account;
    if (!emailVerifiedAt || token.email !== email) return null;
    await transaction.account.update({
      where: { id: token.accountId },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });
    await revokeAccountLinks(transaction, token.account);
    return { account: toAccount(token.account), email: token.email };
  });

export const accountTokenModels: IAccountTokenModels = {
  issue,
  findPendingEmail,
  isLive,
  consumeEmailConfirm,
  consumePasswordReset,
};
