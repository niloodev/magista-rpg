import type { AccountRole, IAccount } from "@magista/shared";

export interface IAccountSession {
  account: IAccount;
  sessionVersion: number;
}

export interface IAccountCredentials extends IAccountSession {
  passwordHash: string;
}

export interface IAccountContact {
  account: IAccount;
  email: string | null;
  verified: boolean;
}

export interface ICreateAccountInput {
  login: string;
  email: string;
  passwordHash: string;
  role: AccountRole;
}

export interface IAccountModels {
  findCredentialsByLogin: (login: string) => Promise<IAccountCredentials | null>;
  findById: (id: string) => Promise<IAccountSession | null>;
  findCredentialsById: (id: string) => Promise<IAccountCredentials | null>;
  listAccounts: () => Promise<IAccount[]>;
  findContactById: (id: string) => Promise<IAccountContact | null>;
  findContactByEmail: (email: string) => Promise<IAccountContact | null>;
  listContacts: () => Promise<IAccountContact[]>;
  /** Sets emails still to be confirmed, all or none (false when one is already in use). */
  assignEmails: (entries: { accountId: string; email: string }[]) => Promise<boolean>;
  countPlayersByIds: (ids: string[]) => Promise<number>;
  /** Null when the login or the email is already in use. */
  createAccount: (input: ICreateAccountInput) => Promise<IAccount | null>;
  /** Creates or overwrites a trusted account (development seed), with the email already confirmed. */
  upsertAccount: (input: ICreateAccountInput) => Promise<IAccount>;
  updatePassword: (id: string, passwordHash: string) => Promise<number>;
  revokeSessions: (id: string) => Promise<void>;
}
