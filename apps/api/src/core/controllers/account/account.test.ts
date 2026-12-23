import { describe, expect, it, vi } from "vitest";

import { createAccountController } from "./account";
import { accountErrors } from "./account.errors";

const found = {
  account: { id: "a", login: "Kael Magnus", role: "PLAYER" as const },
  passwordHash: "x",
};

const EMAIL = "lyra@mesa.com";

function build(account: unknown = found) {
  const deps = {
    accounts: {
      findCredentialsByLogin: vi.fn().mockResolvedValue(account),
      findById: vi.fn().mockResolvedValue({ account: found.account, sessionVersion: 1 }),
      findContactByEmail: vi.fn().mockResolvedValue(null),
      updatePassword: vi.fn().mockResolvedValue(1),
      listAccounts: vi.fn().mockResolvedValue([found.account]),
      createAccount: vi
        .fn()
        .mockImplementation(async ({ login, role }) => ({ id: "new", login, role })),
    },
    hashPassword: vi.fn().mockResolvedValue("hash"),
    generatePassword: () => "gerada1234",
    sendConfirmation: vi.fn().mockResolvedValue(true),
    notifyPasswordResetByGm: vi.fn(),
  };
  return { deps, controller: createAccountController(deps) };
}

describe("account controller", () => {
  it("generates a password when none is given", async () => {
    const { controller, deps } = build();
    expect(await controller.setPassword({ login: "kael magnus" })).toMatchObject({
      payload: { login: "Kael Magnus", password: "gerada1234" },
    });
    expect(deps.accounts.updatePassword).toHaveBeenCalledWith("a", "hash");
  });

  it("rejects short passwords and unknown logins", async () => {
    expect(await build().controller.setPassword({ login: "x", password: "123" })).toEqual({
      error: accountErrors.invalidInput,
    });
    expect(await build(null).controller.setPassword({ login: "x" })).toEqual({
      error: accountErrors.notFound,
    });
  });

  it("lets only the GM list and create player accounts", async () => {
    const gm = { accountId: "gm", role: "GM" as const };
    const player = { accountId: "p", role: "PLAYER" as const };
    expect(await build(null).controller.listAccounts(player)).toEqual({
      error: accountErrors.gmOnly,
    });
    expect(
      await build(null).controller.createAccount(player, { login: "Lyra", email: EMAIL }),
    ).toEqual({
      error: accountErrors.gmOnly,
    });
    const { controller, deps } = build(null);
    expect(await controller.createAccount(gm, { login: " Lyra ", email: EMAIL })).toEqual({
      message: "Conta criada",
      payload: {
        account: { id: "new", login: "Lyra", role: "PLAYER" },
        password: "gerada1234",
        confirmationSent: true,
      },
    });
    expect(deps.accounts.createAccount).toHaveBeenCalledWith({
      login: "Lyra",
      email: EMAIL,
      passwordHash: "hash",
      role: "PLAYER",
    });
    expect(
      await controller.createAccount(gm, { login: "L", email: EMAIL, password: "curta" }),
    ).toEqual({
      error: accountErrors.invalidNewAccount,
    });
  });

  it("gives a player a new password, only for the GM and never for another GM", async () => {
    const gm = { accountId: "gm", role: "GM" as const };
    const id = "3f0c1c5e-7a4b-4c9a-9b1e-0d2f6a8c4e11";
    const { controller, deps } = build();
    expect(await controller.resetPassword({ accountId: id, role: "PLAYER" }, id)).toEqual({
      error: accountErrors.gmOnly,
    });
    expect(await controller.resetPassword(gm, "nada")).toEqual({ error: accountErrors.notFound });
    deps.accounts.findById.mockResolvedValueOnce({
      account: { ...found.account, role: "GM" },
      sessionVersion: 1,
    });
    expect(await controller.resetPassword(gm, id)).toEqual({ error: accountErrors.playersOnly });
    expect(deps.accounts.updatePassword).not.toHaveBeenCalled();
    expect(deps.notifyPasswordResetByGm).not.toHaveBeenCalled();
    expect(await controller.resetPassword(gm, id)).toEqual({
      message: "Senha nova gerada",
      payload: { login: "Kael Magnus", password: "gerada1234" },
    });
    expect(deps.accounts.updatePassword).toHaveBeenCalledWith("a", "hash");
    expect(deps.notifyPasswordResetByGm).toHaveBeenCalledExactlyOnceWith("a");
  });

  it("refuses duplicated logins", async () => {
    const gm = { accountId: "gm", role: "GM" as const };
    expect(
      await build().controller.createAccount(gm, { login: "kael magnus", email: EMAIL }),
    ).toEqual({
      error: accountErrors.loginTaken,
    });
  });

  it("reports a login or email taken by a concurrent creation", async () => {
    const gm = { accountId: "gm", role: "GM" as const };
    const { controller, deps } = build(null);
    deps.accounts.createAccount = vi.fn().mockResolvedValue(null);
    expect(await controller.createAccount(gm, { login: "Lyra", email: EMAIL })).toEqual({
      error: accountErrors.loginOrEmailTaken,
    });
  });

  it("creates a GM account from the command line, with a generated password", async () => {
    const { controller, deps } = build(null);
    expect(await controller.createGm({ login: " Mestre ", email: EMAIL })).toEqual({
      message: "Conta do Mestre criada",
      payload: {
        account: { id: "new", login: "Mestre", role: "GM" },
        password: "gerada1234",
        confirmationSent: true,
      },
    });
    expect(deps.accounts.createAccount).toHaveBeenCalledWith({
      login: "Mestre",
      email: EMAIL,
      passwordHash: "hash",
      role: "GM",
    });
  });

  it("refuses a GM account with a taken login or an invalid input", async () => {
    expect(await build().controller.createGm({ login: "Kael Magnus", email: EMAIL })).toEqual({
      error: accountErrors.loginTaken,
    });
    expect(
      await build(null).controller.createGm({ login: "M", email: EMAIL, password: "curta" }),
    ).toEqual({
      error: accountErrors.invalidNewAccount,
    });
  });

  it("requires a free and valid email and sends the confirmation link", async () => {
    const gm = { accountId: "gm", role: "GM" as const };
    const { controller, deps } = build(null);
    expect(await controller.createAccount(gm, { login: "Lyra" })).toEqual({
      error: accountErrors.invalidNewAccount,
    });
    await controller.createAccount(gm, { login: "Lyra", email: " LYRA@mesa.com " });
    expect(deps.sendConfirmation).toHaveBeenCalledWith(
      { id: "new", login: "Lyra", role: "PLAYER" },
      EMAIL,
    );
    deps.accounts.findContactByEmail.mockResolvedValue({ ...found, email: EMAIL, verified: true });
    expect(await controller.createAccount(gm, { login: "Outra", email: EMAIL })).toEqual({
      error: accountErrors.emailTaken,
    });
    expect(deps.accounts.createAccount).toHaveBeenCalledTimes(1);
  });

  it("keeps the GM account when the confirmation email fails", async () => {
    const { controller, deps } = build(null);
    deps.sendConfirmation.mockResolvedValue(false);
    expect(await controller.createGm({ login: "Mestre", email: EMAIL })).toMatchObject({
      payload: { password: "gerada1234", confirmationSent: false },
    });
  });
});
