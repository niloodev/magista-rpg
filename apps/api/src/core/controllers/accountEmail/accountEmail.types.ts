import type { ControllerResult, IAccount, IAccountEmail } from "@magista/shared";

import type { IAccountContact, IAccountModels } from "@/core/models/account";
import type { IAccountTokenModels } from "@/core/models/accountToken";
import type { IMailMessage } from "@/core/services/mail";

import type { AccountEmailError } from "./accountEmail.errors";

export interface IAccountEmailDeps {
  accounts: Pick<
    IAccountModels,
    | "findContactById"
    | "findContactByEmail"
    | "findCredentialsById"
    | "listContacts"
    | "assignEmails"
  >;
  tokens: IAccountTokenModels;
  verifyPassword: (hash: string, password: string) => Promise<boolean>;
  hashPassword: (password: string) => Promise<string>;
  generateToken: () => string;
  hashToken: (token: string) => string;
  sendMail: (message: IMailMessage) => Promise<void>;
  isMailConfigured: () => boolean;
  /** Runs a task without holding the response; its failures are only logged. */
  runInBackground: (label: string, task: () => Promise<void>) => void;
  webOrigin: () => string;
}

export interface IEmailAssignment {
  login: string;
  email: string;
}

/** What a line of the list does: first email, change of a confirmed or unconfirmed one, or a new link. */
export type EmailAssignmentKind = "new" | "replace" | "replaceConfirmed" | "resend";

export interface IEmailAssignmentPlan {
  problems: string[];
  changes: { contact: IAccountContact; email: string; kind: EmailAssignmentKind }[];
  unchanged: string[];
  withoutEmail: string[];
}

export interface IAssignEmailsPayload {
  /** Reasons that stopped the whole list; nothing is saved when there is any. */
  problems: string[];
  assigned: { login: string; email: string; kind: EmailAssignmentKind; sent: boolean }[];
  unchanged: string[];
  withoutEmail: string[];
}

export interface IAccountEmailController {
  getEmail: (accountId: string) => Promise<ControllerResult<IAccountEmail, AccountEmailError>>;
  /** Registers a new email for the signed-in account; it only counts after the link is confirmed. */
  changeEmail: (
    accountId: string,
    input: unknown,
  ) => Promise<ControllerResult<IAccountEmail, AccountEmailError>>;
  resendConfirmation: (
    accountId: string,
  ) => Promise<ControllerResult<IAccountEmail, AccountEmailError>>;
  confirmEmail: (input: unknown) => Promise<ControllerResult<null, AccountEmailError>>;
  requestPasswordReset: (input: unknown) => Promise<ControllerResult<null, AccountEmailError>>;
  resetPassword: (
    input: unknown,
  ) => Promise<ControllerResult<{ accountId: string }, AccountEmailError>>;
  /** Command line: fills the emails of existing accounts and sends the confirmation links. */
  assignEmails: (
    entries: IEmailAssignment[],
    options: { dryRun: boolean },
  ) => Promise<ControllerResult<IAssignEmailsPayload, AccountEmailError>>;
  /** Issues a confirmation link and tells whether its email went out (failures are only logged). */
  sendConfirmation: (account: IAccount, email: string) => Promise<boolean>;
  /** Tells the confirmed email of the account, if any, that its password changed. */
  notifyPasswordChanged: (accountId: string) => void;
  /** Tells the confirmed email of a player, if any, that the GM generated a new password. */
  notifyPasswordResetByGm: (accountId: string) => void;
}
