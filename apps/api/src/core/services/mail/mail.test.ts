import { describe, expect, it } from "vitest";

import {
  confirmEmailMessage,
  passwordResetByGmMessage,
  resetPasswordMessage,
} from "./mail.messages";
import { describeMailError, resolveMailSettings } from "./mail.utils";

const unset = {
  SMTP_HOST: undefined,
  SMTP_PORT: undefined,
  SMTP_SECURE: false,
  SMTP_USER: undefined,
  SMTP_PASSWORD: undefined,
  MAIL_FROM: undefined,
};

describe("mail settings", () => {
  it("uses the local Mailpit in development and nothing in production without SMTP_HOST", () => {
    expect(resolveMailSettings({ ...unset, NODE_ENV: "development" })).toMatchObject({
      transport: { host: "127.0.0.1", port: 1025, requireTLS: false },
    });
    expect(resolveMailSettings({ ...unset, NODE_ENV: "production" })).toBeNull();
  });

  it("requires TLS in production, from the start or by STARTTLS", () => {
    const production = {
      ...unset,
      NODE_ENV: "production" as const,
      SMTP_HOST: "smtp.mesa.com",
      SMTP_USER: "mesa",
      SMTP_PASSWORD: "segredo",
      MAIL_FROM: "mesa@mesa.com",
    };
    expect(resolveMailSettings(production)).toMatchObject({
      from: "mesa@mesa.com",
      transport: { port: 587, secure: false, requireTLS: true, auth: { user: "mesa" } },
    });
    expect(resolveMailSettings({ ...production, SMTP_SECURE: true })).toMatchObject({
      transport: { port: 465, secure: true },
    });
  });
});

describe("mail errors", () => {
  it("keeps addresses out of the description", () => {
    const error = Object.assign(new Error("550 <ana@mesa.com> unknown"), {
      code: "EENVELOPE",
      responseCode: 550,
      command: "RCPT TO",
      rejected: ["ana@mesa.com"],
    });
    expect(describeMailError(error)).toBe("EENVELOPE 550 RCPT TO");
    expect(describeMailError("falhou")).toBe("erro desconhecido");
  });
});

describe("mail messages", () => {
  it("carries the link in text and HTML, with the login escaped", () => {
    const url = "https://mesa.com/redefinir-senha#token=abc";
    const message = resetPasswordMessage('<b>"Zarkov"</b>', url, 30);
    expect(message.text).toContain(url);
    expect(message.html).toContain(`href="${url}"`);
    expect(message.html).not.toContain("<b>");
    expect(message.html).toContain("&lt;b&gt;&quot;Zarkov&quot;&lt;/b&gt;");
    expect(confirmEmailMessage("Lyra", url, 24).text).toContain("24 horas");
  });

  it("tells the player the GM generated a password, with the login escaped and out of the subject", () => {
    const message = passwordResetByGmMessage("<b>Lyra</b>");
    expect(message.subject).toBe("O Mestre gerou uma senha nova para sua conta na Mesa Magista");
    expect(message.text).toContain("Peça a senha nova ao Mestre");
    expect(message.html).toContain("&lt;b&gt;Lyra&lt;/b&gt;");
    expect(message.html).not.toContain("<b>");
  });
});
