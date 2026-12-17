import type { ControllerResult, IAccount, ICreatedAccount } from "@magista/shared";

import type { IAccountModels } from "@/core/models/account";

import type { IViewer } from "../controllers.types";
import type { AccountError } from "./account.errors";

export interface IAccountControllerDeps {
  accounts: Pick<
    IAccountModels,
    | "findCredentialsByLogin"
    | "findContactByEmail"
    | "updatePassword"
    | "listAccounts"
    | "createAccount"
  >;
  hashPassword: (password: string) => Promise<string>;
  generatePassword: () => string;
  sendConfirmation: (account: IAccount, email: string) => Promise<boolean>;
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
  /** Creates a GM account from the command line (the production table has no seed). */
  createGm: (input: unknown) => Promise<ControllerResult<ICreatedAccount, AccountError>>;
}
