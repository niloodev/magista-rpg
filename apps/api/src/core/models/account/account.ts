import { getDatabase } from "@/core/services/database";

import type { IAccountModels } from "./account.types";
import {
  isUniqueViolation,
  revokeAccountLinks,
  toAccount,
  toContact,
  toLoginKey,
} from "./account.utils";

const findCredentialsByLogin: IAccountModels["findCredentialsByLogin"] = async (login) => {
  const row = await getDatabase().account.findUnique({
    where: { loginKey: toLoginKey(login) },
  });
  if (!row) return null;
  return {
    account: toAccount(row),
    sessionVersion: row.sessionVersion,
    passwordHash: row.passwordHash,
  };
};

const findById: IAccountModels["findById"] = async (id) => {
  const row = await getDatabase().account.findUnique({
    where: { id },
  });
  if (!row) return null;
  return {
    account: toAccount(row),
    sessionVersion: row.sessionVersion,
  };
};

const findCredentialsById: IAccountModels["findCredentialsById"] = async (id) => {
  const row = await getDatabase().account.findUnique({ where: { id } });
  if (!row) return null;
  return {
    account: toAccount(row),
    sessionVersion: row.sessionVersion,
    passwordHash: row.passwordHash,
  };
};

const listAccounts: IAccountModels["listAccounts"] = async () => {
  const rows = await getDatabase().account.findMany({
    orderBy: [{ role: "desc" }, { loginKey: "asc" }],
  });
  return rows.map(toAccount);
};

const findContactById: IAccountModels["findContactById"] = async (id) => {
  const row = await getDatabase().account.findUnique({ where: { id } });
  return row && toContact(row);
};

const findContactByEmail: IAccountModels["findContactByEmail"] = async (email) => {
  const row = await getDatabase().account.findUnique({ where: { email } });
  return row && toContact(row);
};

const listContacts: IAccountModels["listContacts"] = async () => {
  const rows = await getDatabase().account.findMany({ orderBy: { loginKey: "asc" } });
  return rows.map(toContact);
};

const assignEmails: IAccountModels["assignEmails"] = async (entries) => {
  const database = getDatabase();
  try {
    await database.$transaction(
      entries.map(({ accountId, email }) =>
        database.account.update({
          where: { id: accountId },
          data: { email, emailVerifiedAt: null, tokens: { deleteMany: {} } },
        }),
      ),
    );
    return true;
  } catch (error) {
    if (isUniqueViolation(error)) return false;
    throw error;
  }
};

const countPlayersByIds: IAccountModels["countPlayersByIds"] = async (ids) =>
  getDatabase().account.count({ where: { id: { in: ids }, role: "PLAYER" } });

const createAccount: IAccountModels["createAccount"] = async ({
  login,
  email,
  passwordHash,
  role,
}) => {
  try {
    const row = await getDatabase().account.create({
      data: { login: login.trim(), loginKey: toLoginKey(login), email, passwordHash, role },
    });
    return toAccount(row);
  } catch (error) {
    if (isUniqueViolation(error)) return null;
    throw error;
  }
};

const upsertAccount: IAccountModels["upsertAccount"] = async ({
  login,
  email,
  passwordHash,
  role,
}) => {
  const loginKey = toLoginKey(login);
  const emailVerifiedAt = new Date();
  const row = await getDatabase().account.upsert({
    where: { loginKey },
    create: { login: login.trim(), loginKey, email, emailVerifiedAt, passwordHash, role },
    update: {
      login: login.trim(),
      email,
      emailVerifiedAt,
      passwordHash,
      role,
      sessionVersion: { increment: 1 },
      tokens: { deleteMany: {} },
    },
  });
  return toAccount(row);
};

const updatePassword: IAccountModels["updatePassword"] = (id, passwordHash) =>
  getDatabase().$transaction(async (transaction) => {
    const row = await transaction.account.update({
      where: { id },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });
    await revokeAccountLinks(transaction, row);
    return row.sessionVersion;
  });

const revokeSessions: IAccountModels["revokeSessions"] = async (id) => {
  await getDatabase().account.update({ where: { id }, data: { sessionVersion: { increment: 1 } } });
};

export const accountModels: IAccountModels = {
  findCredentialsByLogin,
  findById,
  findCredentialsById,
  listAccounts,
  findContactById,
  findContactByEmail,
  listContacts,
  assignEmails,
  countPlayersByIds,
  createAccount,
  upsertAccount,
  updatePassword,
  revokeSessions,
};

export { findCredentialsByLogin, findById, upsertAccount, updatePassword, revokeSessions };
