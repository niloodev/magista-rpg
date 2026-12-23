import {
  ACCOUNT_LINK_PATHS,
  changeEmailInputSchema,
  confirmEmailInputSchema,
  EMAIL_CONFIRM_TTL_HOURS,
  forgotPasswordInputSchema,
  PASSWORD_RESET_TTL_MINUTES,
  resetPasswordInputSchema,
} from "@magista/shared";

import { accountModels, type IAccountContact } from "@/core/models/account";
import { accountTokenModels } from "@/core/models/accountToken";
import {
  generateAccountToken,
  hashAccountToken,
  hashPassword,
  verifyPassword,
} from "@/core/services/auth";
import { getEnv } from "@/core/services/env";
import {
  confirmEmailMessage,
  emailChangedMessage,
  emailChangeRequestedMessage,
  isMailConfigured,
  passwordChangedMessage,
  passwordResetByGmMessage,
  resetPasswordMessage,
  sendMail,
  type IMailContent,
} from "@/core/services/mail";

import { runInBackground } from "../controllers.utils";
import { FORGOT_PASSWORD_MESSAGE, MINUTE_MS } from "./accountEmail.constants";
import { accountEmailErrors } from "./accountEmail.errors";
import type { IAccountEmailController, IAccountEmailDeps } from "./accountEmail.types";
import { accountLink, planEmailAssignments } from "./accountEmail.utils";

/**
 * Builds the controller of account emails: registering and confirming an address and resetting the password by a
 * link. Only a confirmed email receives reset links. Asking for a reset always answers the same and does the
 * whole lookup in the background, so neither the text nor the response time tells whether the account exists.
 */
export function createAccountEmailController(deps: IAccountEmailDeps): IAccountEmailController {
  const describe = async (contact: IAccountContact) => {
    const pending = await deps.tokens.findPendingEmail(contact.account.id);
    return {
      email: contact.email,
      verified: contact.verified,
      pendingEmail: pending === contact.email ? null : pending,
    };
  };

  const sendConfirmation: IAccountEmailController["sendConfirmation"] = async (account, email) => {
    try {
      const token = deps.generateToken();
      await deps.tokens.issue({
        accountId: account.id,
        kind: "EMAIL_CONFIRM",
        tokenHash: deps.hashToken(token),
        email,
        expiresAt: new Date(Date.now() + EMAIL_CONFIRM_TTL_HOURS * 60 * MINUTE_MS),
      });
      const url = accountLink(deps.webOrigin(), ACCOUNT_LINK_PATHS.confirmEmail, token);
      await deps.sendMail({
        to: email,
        ...confirmEmailMessage(account.login, url, EMAIL_CONFIRM_TTL_HOURS),
      });
      return true;
    } catch (error) {
      console.error("email confirmation failed:", error);
      return false;
    }
  };

  const sendPasswordReset = async (email: string) => {
    const contact = await deps.accounts.findContactByEmail(email);
    if (!contact?.verified) return;
    const token = deps.generateToken();
    await deps.tokens.issue({
      accountId: contact.account.id,
      kind: "PASSWORD_RESET",
      tokenHash: deps.hashToken(token),
      email,
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MINUTES * MINUTE_MS),
    });
    const url = accountLink(deps.webOrigin(), ACCOUNT_LINK_PATHS.resetPassword, token);
    await deps.sendMail({
      to: email,
      ...resetPasswordMessage(contact.account.login, url, PASSWORD_RESET_TTL_MINUTES),
    });
  };

  const getEmail: IAccountEmailController["getEmail"] = async (accountId) => {
    try {
      const contact = await deps.accounts.findContactById(accountId);
      if (!contact) return { error: accountEmailErrors.accountNotFound };
      return { message: "E-mail carregado", payload: await describe(contact) };
    } catch (error) {
      console.error("getEmail failed:", error);
      return { error: accountEmailErrors.unexpected };
    }
  };

  const changeEmail: IAccountEmailController["changeEmail"] = async (accountId, input) => {
    const parsed = changeEmailInputSchema.safeParse(input);
    if (!parsed.success) return { error: accountEmailErrors.invalidEmailChange };
    const { currentPassword, email } = parsed.data;
    try {
      const credentials = await deps.accounts.findCredentialsById(accountId);
      const contact = await deps.accounts.findContactById(accountId);
      if (!credentials || !contact) return { error: accountEmailErrors.accountNotFound };
      if (!(await deps.verifyPassword(credentials.passwordHash, currentPassword)))
        return { error: accountEmailErrors.wrongPassword };
      if (contact.verified && contact.email === email)
        return { error: accountEmailErrors.emailUnchanged };
      const owner = await deps.accounts.findContactByEmail(email);
      if (owner && owner.account.id !== accountId) return { error: accountEmailErrors.emailTaken };
      if (!(await sendConfirmation(contact.account, email)))
        return { error: accountEmailErrors.mailFailed };
      const { email: confirmedEmail, verified } = contact;
      if (verified && confirmedEmail)
        deps.runInBackground("email change request notice", () =>
          deps.sendMail({
            to: confirmedEmail,
            ...emailChangeRequestedMessage(contact.account.login),
          }),
        );
      return {
        message: "Enviamos um link de confirmação para o novo e-mail",
        payload: {
          email: contact.email,
          verified: contact.verified,
          pendingEmail: email === contact.email ? null : email,
        },
      };
    } catch (error) {
      console.error("changeEmail failed:", error);
      return { error: accountEmailErrors.unexpected };
    }
  };

  const resendConfirmation: IAccountEmailController["resendConfirmation"] = async (accountId) => {
    try {
      const contact = await deps.accounts.findContactById(accountId);
      if (!contact) return { error: accountEmailErrors.accountNotFound };
      const status = await describe(contact);
      const target = status.pendingEmail ?? (contact.verified ? null : contact.email);
      if (!target) return { error: accountEmailErrors.nothingToConfirm };
      if (!(await sendConfirmation(contact.account, target)))
        return { error: accountEmailErrors.mailFailed };
      return { message: "Enviamos um novo link de confirmação", payload: status };
    } catch (error) {
      console.error("resendConfirmation failed:", error);
      return { error: accountEmailErrors.unexpected };
    }
  };

  const confirmEmail: IAccountEmailController["confirmEmail"] = async (input) => {
    const parsed = confirmEmailInputSchema.safeParse(input);
    if (!parsed.success) return { error: accountEmailErrors.invalidLink };
    try {
      const confirmed = await deps.tokens.consumeEmailConfirm(deps.hashToken(parsed.data.token));
      if (!confirmed) return { error: accountEmailErrors.invalidLink };
      if (confirmed === "taken") return { error: accountEmailErrors.emailTaken };
      const { account, previousEmail } = confirmed;
      if (previousEmail)
        deps.runInBackground("email change notice", () =>
          deps.sendMail({ to: previousEmail, ...emailChangedMessage(account.login) }),
        );
      return { message: "E-mail confirmado", payload: null };
    } catch (error) {
      console.error("confirmEmail failed:", error);
      return { error: accountEmailErrors.unexpected };
    }
  };

  const requestPasswordReset: IAccountEmailController["requestPasswordReset"] = async (input) => {
    const parsed = forgotPasswordInputSchema.safeParse(input);
    if (!parsed.success) return { error: accountEmailErrors.invalidEmail };
    if (!deps.isMailConfigured()) return { error: accountEmailErrors.mailDisabled };
    deps.runInBackground("password reset", () => sendPasswordReset(parsed.data.email));
    return { message: FORGOT_PASSWORD_MESSAGE, payload: null };
  };

  const resetPassword: IAccountEmailController["resetPassword"] = async (input) => {
    const parsed = resetPasswordInputSchema.safeParse(input);
    if (!parsed.success) {
      const badToken = parsed.error.issues.some((issue) => issue.path[0] !== "newPassword");
      return {
        error: badToken ? accountEmailErrors.invalidLink : accountEmailErrors.invalidNewPassword,
      };
    }
    try {
      const tokenHash = deps.hashToken(parsed.data.token);
      if (!(await deps.tokens.isLive(tokenHash, "PASSWORD_RESET")))
        return { error: accountEmailErrors.invalidLink };
      const reset = await deps.tokens.consumePasswordReset(
        tokenHash,
        await deps.hashPassword(parsed.data.newPassword),
      );
      if (!reset) return { error: accountEmailErrors.invalidLink };
      deps.runInBackground("password change notice", () =>
        deps.sendMail({ to: reset.email, ...passwordChangedMessage(reset.account.login) }),
      );
      return {
        message: "Senha redefinida. Entre com a nova senha.",
        payload: { accountId: reset.account.id },
      };
    } catch (error) {
      console.error("resetPassword failed:", error);
      return { error: accountEmailErrors.unexpected };
    }
  };

  const assignEmails: IAccountEmailController["assignEmails"] = async (entries, { dryRun }) => {
    try {
      const plan = planEmailAssignments(await deps.accounts.listContacts(), entries);
      const { problems, changes, unchanged, withoutEmail } = plan;
      const toAssigned = (sent: boolean) => (change: (typeof changes)[number]) => ({
        login: change.contact.account.login,
        email: change.email,
        kind: change.kind,
        sent,
      });
      if (problems.length > 0 || dryRun)
        return {
          message: "Lista conferida, nada foi alterado",
          payload: { problems, assigned: changes.map(toAssigned(false)), unchanged, withoutEmail },
        };
      const saved = await deps.accounts.assignEmails(
        changes.map(({ contact, email }) => ({ accountId: contact.account.id, email })),
      );
      if (!saved) return { error: accountEmailErrors.emailTaken };
      const assigned = [];
      for (const change of changes) {
        const sent = await sendConfirmation(change.contact.account, change.email);
        assigned.push(toAssigned(sent)(change));
      }
      return {
        message: "E-mails atualizados",
        payload: { problems, assigned, unchanged, withoutEmail },
      };
    } catch (error) {
      console.error("assignEmails failed:", error);
      return { error: accountEmailErrors.unexpected };
    }
  };

  const notifyConfirmed = (
    accountId: string,
    label: string,
    toMessage: (login: string) => IMailContent,
  ) =>
    deps.runInBackground(label, async () => {
      const contact = await deps.accounts.findContactById(accountId);
      if (!contact?.verified || !contact.email) return;
      await deps.sendMail({ to: contact.email, ...toMessage(contact.account.login) });
    });

  const notifyPasswordChanged: IAccountEmailController["notifyPasswordChanged"] = (accountId) =>
    notifyConfirmed(accountId, "password change notice", passwordChangedMessage);

  const notifyPasswordResetByGm: IAccountEmailController["notifyPasswordResetByGm"] = (accountId) =>
    notifyConfirmed(accountId, "password reset by GM notice", passwordResetByGmMessage);

  return {
    getEmail,
    changeEmail,
    resendConfirmation,
    confirmEmail,
    requestPasswordReset,
    resetPassword,
    assignEmails,
    sendConfirmation,
    notifyPasswordChanged,
    notifyPasswordResetByGm,
  };
}

export const accountEmailController = createAccountEmailController({
  accounts: accountModels,
  tokens: accountTokenModels,
  verifyPassword,
  hashPassword,
  generateToken: generateAccountToken,
  hashToken: hashAccountToken,
  sendMail,
  isMailConfigured,
  runInBackground,
  webOrigin: () => getEnv().WEB_ORIGIN,
});
