import type { ControllerResult, IAccount, ICreatedAccount, IResetPassword } from "@magista/shared";

import type { IAccountModels } from "@/core/models/account";

import type { IViewer } from "../controllers.types";
import type { AccountError } from "./account.errors";

export interface IAccountControllerDeps {
  accounts: Pick<
    IAccountModels,
    | "findCredentialsByLogin"
    | "findContactByEmail"
    | "findById"
    | "updatePassword"
    | "listAccounts"
    | "createAccount"
  >;
  hashPassword: (password: string) => Promise<string>;
  generatePassword: () => string;
  sendConfirmation: (account: IAccount, email: string) => Promise<boolean>;
  notifyPasswordResetByGm: (accountId: string) => void;
}

export interface IAccountController {
  setPassword: (input: {
    login: string;
    password?: string;
  }) => Promise<ControllerResult<{ login: string; password: string }, AccountError>>;
  listAccounts: (viewer: IViewer) => Promise<ControllerResult<IAccount[], AccountError>>;
  createAccount: (
    viewer: IViewer,
    input: unknown,
  ) => Promise<ControllerResult<ICreatedAccount, AccountError>>;
  /** A new generated password for a player who lost theirs; every open session of the account ends. */
  resetPassword: (
    viewer: IViewer,
    accountId: string,
  ) => Promise<ControllerResult<IResetPassword, AccountError>>;
  /** Creates a GM account from the command line (the production table has no seed). */
  createGm: (input: unknown) => Promise<ControllerResult<ICreatedAccount, AccountError>>;
}
