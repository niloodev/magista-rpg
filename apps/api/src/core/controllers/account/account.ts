import { createAccountInputSchema, type AccountRole, type ICreatedAccount } from "@magista/shared";
import { z } from "zod";

import { accountEmailController } from "@/core/controllers/accountEmail";
import { accountModels } from "@/core/models/account";
import { generatePassword, hashPassword, PASSWORD_MIN_LENGTH } from "@/core/services/auth";

import { accountErrors, type AccountError } from "./account.errors";
import type { IAccountController, IAccountControllerDeps } from "./account.types";

const setPasswordSchema = z.object({
  login: z.string().trim().min(1),
  password: z.string().min(PASSWORD_MIN_LENGTH).optional(),
});

/**
 * Builds the account controller used by GM tooling: password resets and GM accounts (CLI), listing and
 * creating player accounts and giving one a new password (library screen). New accounts get a link to confirm their email.
 */
export function createAccountController(deps: IAccountControllerDeps): IAccountController {
  const setPassword: IAccountController["setPassword"] = async (input) => {
    const parsed = setPasswordSchema.safeParse(input);
    if (!parsed.success) return { error: accountErrors.invalidInput };
    try {
      const found = await deps.accounts.findCredentialsByLogin(parsed.data.login);
      if (!found) return { error: accountErrors.notFound };
      const password = parsed.data.password ?? deps.generatePassword();
      await deps.accounts.updatePassword(found.account.id, await deps.hashPassword(password));
      return { message: "Senha alterada", payload: { login: found.account.login, password } };
    } catch (error) {
      console.error("setPassword failed:", error);
      return { error: accountErrors.unexpected };
    }
  };

  const listAccounts: IAccountController["listAccounts"] = async (viewer) => {
    if (viewer.role !== "GM") return { error: accountErrors.gmOnly };
    try {
      return { message: "Contas carregadas", payload: await deps.accounts.listAccounts() };
    } catch (error) {
      console.error("listAccounts failed:", error);
      return { error: accountErrors.unexpected };
    }
  };

  const register = async (
    input: unknown,
    role: AccountRole,
  ): Promise<ICreatedAccount | { error: AccountError }> => {
    const parsed = createAccountInputSchema.safeParse(input);
    if (!parsed.success) return { error: accountErrors.invalidNewAccount };
    const { login, email } = parsed.data;
    if (await deps.accounts.findCredentialsByLogin(login))
      return { error: accountErrors.loginTaken };
    if (await deps.accounts.findContactByEmail(email)) return { error: accountErrors.emailTaken };
    const password = parsed.data.password ?? deps.generatePassword();
    const account = await deps.accounts.createAccount({
      login,
      email,
      passwordHash: await deps.hashPassword(password),
      role,
    });
    if (!account) return { error: accountErrors.loginOrEmailTaken };
    return { account, password, confirmationSent: await deps.sendConfirmation(account, email) };
  };

  const createAccount: IAccountController["createAccount"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: accountErrors.gmOnly };
    try {
      const created = await register(input, "PLAYER");
      return "error" in created ? created : { message: "Conta criada", payload: created };
    } catch (error) {
      console.error("createAccount failed:", error);
      return { error: accountErrors.unexpected };
    }
  };

  const resetPassword: IAccountController["resetPassword"] = async (viewer, accountId) => {
    if (viewer.role !== "GM") return { error: accountErrors.gmOnly };
    try {
      const session = z.uuid().safeParse(accountId).success
        ? await deps.accounts.findById(accountId)
        : null;
      if (!session) return { error: accountErrors.notFound };
      const { account } = session;
      if (account.role !== "PLAYER") return { error: accountErrors.playersOnly };
      const password = deps.generatePassword();
      await deps.accounts.updatePassword(account.id, await deps.hashPassword(password));
      deps.notifyPasswordResetByGm(account.id);
      return { message: "Senha nova gerada", payload: { login: account.login, password } };
    } catch (error) {
      console.error("resetPassword failed:", error);
      return { error: accountErrors.unexpected };
    }
  };

  const createGm: IAccountController["createGm"] = async (input) => {
    try {
      const created = await register(input, "GM");
      return "error" in created ? created : { message: "Conta do Mestre criada", payload: created };
    } catch (error) {
      console.error("createGm failed:", error);
      return { error: accountErrors.unexpected };
    }
  };

  return { setPassword, listAccounts, createAccount, resetPassword, createGm };
}

export const accountController = createAccountController({
  accounts: accountModels,
  hashPassword,
  generatePassword,
  sendConfirmation: accountEmailController.sendConfirmation,
  notifyPasswordResetByGm: accountEmailController.notifyPasswordResetByGm,
});
