import { describe, expect, it, vi } from "vitest";

import { createAccountEmailController } from "./accountEmail";
import { FORGOT_PASSWORD_MESSAGE } from "./accountEmail.constants";
import { accountEmailErrors } from "./accountEmail.errors";
import type { IAccountEmailDeps } from "./accountEmail.types";

const account = { id: "acc-1", login: "Zarkov", role: "PLAYER" as const };

const EMAIL = "zarkov@mesa.com";

const TOKEN = "t".repeat(43);

const contact = { account, email: EMAIL, verified: true };

interface IOverrides {
  accounts?: Partial<IAccountEmailDeps["accounts"]>;
  tokens?: Partial<IAccountEmailDeps["tokens"]>;
  passwordOk?: boolean;
}

function build({ accounts, tokens, passwordOk = true }: IOverrides = {}) {
  const tasks: Promise<void>[] = [];
  const deps = {
    accounts: {
      findContactById: vi.fn().mockResolvedValue(contact),
      findContactByEmail: vi.fn().mockResolvedValue(null),
      findCredentialsById: vi
        .fn()
        .mockResolvedValue({ account, sessionVersion: 1, passwordHash: "hash" }),
      listContacts: vi.fn().mockResolvedValue([contact]),
      assignEmails: vi.fn().mockResolvedValue(true),
      ...accounts,
    },
    tokens: {
      issue: vi.fn().mockResolvedValue(undefined),
      findPendingEmail: vi.fn().mockResolvedValue(null),
      isLive: vi.fn().mockResolvedValue(true),
      consumeEmailConfirm: vi
        .fn()
        .mockResolvedValue({ account, email: EMAIL, previousEmail: null }),
      consumePasswordReset: vi.fn().mockResolvedValue({ account, email: EMAIL }),
      ...tokens,
    },
    verifyPassword: vi.fn().mockResolvedValue(passwordOk),
    hashPassword: vi.fn().mockResolvedValue("new-hash"),
    generateToken: () => TOKEN,
    hashToken: (token: string) => `sha:${token}`,
    sendMail: vi.fn().mockResolvedValue(undefined),
    isMailConfigured: vi.fn().mockReturnValue(true),
    runInBackground: (_label: string, task: () => Promise<void>) => void tasks.push(task()),
    webOrigin: () => "https://mesa.com",
  } satisfies IAccountEmailDeps;
  return {
    deps,
    controller: createAccountEmailController(deps),
    settle: () => Promise.all(tasks),
  };
}

describe("password reset request", () => {
  it("emails a link with the token in the fragment and stores only its digest", async () => {
    const { controller, deps, settle } = build({
      accounts: { findContactByEmail: vi.fn().mockResolvedValue(contact) },
    });
    const before = Date.now();
    expect(await controller.requestPasswordReset({ email: " ZARKOV@mesa.com " })).toEqual({
      message: FORGOT_PASSWORD_MESSAGE,
      payload: null,
    });
    await settle();
    expect(deps.tokens.issue).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId: "acc-1",
        kind: "PASSWORD_RESET",
        tokenHash: `sha:${TOKEN}`,
        email: EMAIL,
      }),
    );
    const { expiresAt } = vi.mocked(deps.tokens.issue).mock.calls[0]?.[0] as { expiresAt: Date };
    expect(expiresAt.getTime() - before).toBeGreaterThanOrEqual(30 * 60_000);
    expect(expiresAt.getTime() - before).toBeLessThan(31 * 60_000);
    expect(deps.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: EMAIL,
        text: expect.stringContaining(`https://mesa.com/redefinir-senha#token=${TOKEN}`),
      }),
    );
  });

  it("answers the same for unknown and unconfirmed emails, sending nothing", async () => {
    for (const found of [null, { ...contact, verified: false }]) {
      const { controller, deps, settle } = build({
        accounts: { findContactByEmail: vi.fn().mockResolvedValue(found) },
      });
      expect(await controller.requestPasswordReset({ email: EMAIL })).toEqual({
        message: FORGOT_PASSWORD_MESSAGE,
        payload: null,
      });
      await settle();
      expect(deps.tokens.issue).not.toHaveBeenCalled();
      expect(deps.sendMail).not.toHaveBeenCalled();
    }
  });

  it("says when email is turned off, without looking the account up", async () => {
    const { controller, deps } = build();
    deps.isMailConfigured.mockReturnValue(false);
    expect(await controller.requestPasswordReset({ email: EMAIL })).toEqual({
      error: accountEmailErrors.mailDisabled,
    });
    expect(deps.accounts.findContactByEmail).not.toHaveBeenCalled();
  });

  it("refuses a malformed email", async () => {
    expect(await build().controller.requestPasswordReset({ email: "zarkov" })).toEqual({
      error: accountEmailErrors.invalidEmail,
    });
  });
});

describe("password reset", () => {
  const input = { token: TOKEN, newPassword: "senha-nova-1" };

  it("stores the new password once and warns the account by email", async () => {
    const { controller, deps, settle } = build();
    expect(await controller.resetPassword(input)).toMatchObject({
      payload: { accountId: "acc-1" },
    });
    await settle();
    expect(deps.tokens.consumePasswordReset).toHaveBeenCalledWith(`sha:${TOKEN}`, "new-hash");
    expect(deps.sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: EMAIL }));
  });

  it("refuses dead links without hashing, and links used by a concurrent request", async () => {
    const dead = build({ tokens: { isLive: vi.fn().mockResolvedValue(false) } });
    expect(await dead.controller.resetPassword(input)).toEqual({
      error: accountEmailErrors.invalidLink,
    });
    expect(dead.deps.hashPassword).not.toHaveBeenCalled();
    const raced = build({ tokens: { consumePasswordReset: vi.fn().mockResolvedValue(null) } });
    expect(await raced.controller.resetPassword(input)).toEqual({
      error: accountEmailErrors.invalidLink,
    });
    expect(raced.deps.sendMail).not.toHaveBeenCalled();
  });

  it("tells a bad token from a short password", async () => {
    const { controller, deps } = build();
    expect(await controller.resetPassword({ ...input, token: "x" })).toEqual({
      error: accountEmailErrors.invalidLink,
    });
    expect(await controller.resetPassword({ ...input, newPassword: "curta" })).toEqual({
      error: accountEmailErrors.invalidNewPassword,
    });
    expect(await controller.resetPassword(null)).toEqual({
      error: accountEmailErrors.invalidLink,
    });
    expect(deps.tokens.isLive).not.toHaveBeenCalled();
  });
});

describe("account email", () => {
  const input = { currentPassword: "senha-atual", email: "novo@mesa.com" };

  it("keeps the current email until the new one is confirmed", async () => {
    const { controller, deps, settle } = build();
    expect(await controller.changeEmail("acc-1", input)).toMatchObject({
      payload: { email: EMAIL, verified: true, pendingEmail: "novo@mesa.com" },
    });
    await settle();
    expect(deps.tokens.issue).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "EMAIL_CONFIRM", email: "novo@mesa.com" }),
    );
    expect(deps.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "novo@mesa.com",
        text: expect.stringContaining(`https://mesa.com/confirmar-email#token=${TOKEN}`),
      }),
    );
  });

  it("warns the confirmed address as soon as a change is asked for", async () => {
    const { controller, deps, settle } = build();
    await controller.changeEmail("acc-1", input);
    await settle();
    expect(deps.sendMail.mock.calls.map(([message]) => message.to)).toEqual([
      "novo@mesa.com",
      EMAIL,
    ]);
  });

  it("reports a link that could not be sent", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { controller, deps } = build({
      tokens: { findPendingEmail: vi.fn().mockResolvedValue("novo@mesa.com") },
    });
    deps.sendMail.mockRejectedValue(new Error("smtp down"));
    expect(await controller.changeEmail("acc-1", input)).toEqual({
      error: accountEmailErrors.mailFailed,
    });
    expect(await controller.resendConfirmation("acc-1")).toEqual({
      error: accountEmailErrors.mailFailed,
    });
  });

  it("shows the email of the account and only a pending one that differs", async () => {
    expect(await build().controller.getEmail("acc-1")).toMatchObject({
      payload: { email: EMAIL, verified: true, pendingEmail: null },
    });
    for (const [pending, shown] of [
      ["novo@mesa.com", "novo@mesa.com"],
      [EMAIL, null],
    ]) {
      const { controller } = build({
        tokens: { findPendingEmail: vi.fn().mockResolvedValue(pending) },
      });
      expect(await controller.getEmail("acc-1")).toMatchObject({
        payload: { pendingEmail: shown },
      });
    }
    const missing = build({ accounts: { findContactById: vi.fn().mockResolvedValue(null) } });
    expect(await missing.controller.getEmail("acc-1")).toEqual({
      error: accountEmailErrors.accountNotFound,
    });
  });

  it("refuses a wrong password, a taken email and the email already confirmed", async () => {
    const wrong = build({ passwordOk: false });
    expect(await wrong.controller.changeEmail("acc-1", input)).toEqual({
      error: accountEmailErrors.wrongPassword,
    });
    const taken = build({
      accounts: {
        findContactByEmail: vi
          .fn()
          .mockResolvedValue({ ...contact, account: { ...account, id: "acc-2" } }),
      },
    });
    expect(await taken.controller.changeEmail("acc-1", input)).toEqual({
      error: accountEmailErrors.emailTaken,
    });
    const same = build();
    expect(await same.controller.changeEmail("acc-1", { ...input, email: EMAIL })).toEqual({
      error: accountEmailErrors.emailUnchanged,
    });
    expect(await same.controller.changeEmail("acc-1", { email: EMAIL })).toEqual({
      error: accountEmailErrors.invalidEmailChange,
    });
    for (const { deps } of [wrong, taken, same]) expect(deps.sendMail).not.toHaveBeenCalled();
  });

  it("sends the link again to the email still waiting, or refuses when there is none", async () => {
    const pending = build({
      tokens: { findPendingEmail: vi.fn().mockResolvedValue("novo@mesa.com") },
    });
    expect(await pending.controller.resendConfirmation("acc-1")).toMatchObject({
      payload: { pendingEmail: "novo@mesa.com" },
    });
    await pending.settle();
    expect(pending.deps.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "novo@mesa.com" }),
    );
    const unconfirmed = build({
      accounts: { findContactById: vi.fn().mockResolvedValue({ ...contact, verified: false }) },
    });
    await unconfirmed.controller.resendConfirmation("acc-1");
    await unconfirmed.settle();
    expect(unconfirmed.deps.sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: EMAIL }));
    expect(await build().controller.resendConfirmation("acc-1")).toEqual({
      error: accountEmailErrors.nothingToConfirm,
    });
  });

  it("confirms once, warning the replaced address", async () => {
    const { controller, deps, settle } = build({
      tokens: {
        consumeEmailConfirm: vi
          .fn()
          .mockResolvedValueOnce({ account, email: "novo@mesa.com", previousEmail: EMAIL })
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce("taken"),
      },
    });
    expect(await controller.confirmEmail({ token: TOKEN })).toMatchObject({ payload: null });
    await settle();
    expect(deps.sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: EMAIL }));
    expect(await controller.confirmEmail({ token: TOKEN })).toEqual({
      error: accountEmailErrors.invalidLink,
    });
    expect(await controller.confirmEmail({ token: TOKEN })).toEqual({
      error: accountEmailErrors.emailTaken,
    });
    expect(await controller.confirmEmail({ token: "x" })).toEqual({
      error: accountEmailErrors.invalidLink,
    });
  });

  it("warns about a password change only on a confirmed email", async () => {
    const confirmed = build();
    confirmed.controller.notifyPasswordChanged("acc-1");
    await confirmed.settle();
    expect(confirmed.deps.sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: EMAIL }));
    const unconfirmed = build({
      accounts: { findContactById: vi.fn().mockResolvedValue({ ...contact, verified: false }) },
    });
    unconfirmed.controller.notifyPasswordChanged("acc-1");
    await unconfirmed.settle();
    expect(unconfirmed.deps.sendMail).not.toHaveBeenCalled();
  });

  it("tells a player that the GM generated a password, only on a confirmed email", async () => {
    const confirmed = build();
    confirmed.controller.notifyPasswordResetByGm("acc-1");
    await confirmed.settle();
    expect(confirmed.deps.sendMail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: EMAIL, subject: expect.stringContaining("O Mestre gerou") }),
    );
    const unconfirmed = build({
      accounts: { findContactById: vi.fn().mockResolvedValue({ ...contact, verified: false }) },
    });
    unconfirmed.controller.notifyPasswordResetByGm("acc-1");
    await unconfirmed.settle();
    expect(unconfirmed.deps.sendMail).not.toHaveBeenCalled();
  });
});

describe("email list from the command line", () => {
  const lyra = {
    account: { id: "acc-2", login: "Lyra", role: "PLAYER" as const },
    email: null,
    verified: false,
  };
  const talis = { ...lyra, account: { ...lyra.account, id: "acc-3", login: "Talis" } };
  const listContacts = () => vi.fn().mockResolvedValue([contact, lyra, talis]);

  it("fills the emails, sends the links and lists who is still missing", async () => {
    const { controller, deps } = build({ accounts: { listContacts: listContacts() } });
    const result = await controller.assignEmails(
      [
        { login: "lyra", email: "Lyra@mesa.com" },
        { login: "Zarkov", email: EMAIL },
      ],
      { dryRun: false },
    );
    expect(result).toMatchObject({
      payload: {
        problems: [],
        assigned: [{ login: "Lyra", email: "lyra@mesa.com", kind: "new", sent: true }],
        unchanged: ["Zarkov"],
        withoutEmail: ["Talis"],
      },
    });
    expect(deps.accounts.assignEmails).toHaveBeenCalledWith([
      { accountId: "acc-2", email: "lyra@mesa.com" },
    ]);
    expect(deps.sendMail).toHaveBeenCalledTimes(1);
  });

  it("changes nothing when the list has any problem or on a dry run", async () => {
    const { controller, deps } = build({ accounts: { listContacts: listContacts() } });
    const result = await controller.assignEmails(
      [
        { login: "Lyra", email: EMAIL },
        { login: "Ninguém", email: "x@mesa.com" },
        { login: "Talis", email: "talis" },
      ],
      { dryRun: false },
    );
    expect(result).toMatchObject({ payload: { problems: { length: 3 } } });
    await controller.assignEmails([{ login: "Lyra", email: "lyra@mesa.com" }], { dryRun: true });
    expect(deps.accounts.assignEmails).not.toHaveBeenCalled();
    expect(deps.sendMail).not.toHaveBeenCalled();
  });

  it("sends a new link to an unconfirmed email and flags a confirmed one being replaced", async () => {
    const waiting = { ...lyra, email: "lyra@mesa.com" };
    const { controller } = build({
      accounts: { listContacts: vi.fn().mockResolvedValue([contact, waiting]) },
    });
    const list = [
      { login: "Lyra", email: "lyra@mesa.com" },
      { login: "Zarkov", email: "outro@mesa.com" },
    ];
    expect(await controller.assignEmails(list, { dryRun: true })).toMatchObject({
      payload: { assigned: [{ kind: "resend" }, { kind: "replaceConfirmed" }], unchanged: [] },
    });
  });

  it("refuses repeated logins and emails", async () => {
    const { controller } = build({ accounts: { listContacts: listContacts() } });
    const list = [
      { login: "Lyra", email: "a@mesa.com" },
      { login: " LYRA ", email: "b@mesa.com" },
      { login: "Talis", email: "A@mesa.com" },
    ];
    expect(await controller.assignEmails(list, { dryRun: true })).toMatchObject({
      payload: {
        problems: [expect.stringContaining("login repetido"), expect.stringContaining("repetido")],
      },
    });
  });

  it("reports an email taken while saving and links that did not go out", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const list = [{ login: "Lyra", email: "lyra@mesa.com" }];
    const taken = build({
      accounts: { listContacts: listContacts(), assignEmails: vi.fn().mockResolvedValue(false) },
    });
    expect(await taken.controller.assignEmails(list, { dryRun: false })).toEqual({
      error: accountEmailErrors.emailTaken,
    });
    const offline = build({ accounts: { listContacts: listContacts() } });
    offline.deps.sendMail.mockRejectedValue(new Error("smtp down"));
    expect(await offline.controller.assignEmails(list, { dryRun: false })).toMatchObject({
      payload: { assigned: [{ login: "Lyra", sent: false }] },
    });
  });
});
