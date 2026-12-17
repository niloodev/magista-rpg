import {
  DEV_MAIL_FROM,
  DEV_SMTP_HOST,
  DEV_SMTP_PORT,
  SMTP_SECURE_PORT,
  SMTP_SUBMISSION_PORT,
  SMTP_TIMEOUT_MS,
} from "./mail.constants";
import type { IMailSettings, MailEnv } from "./mail.types";

/**
 * SMTP connection from the environment. Outside production it falls back to the local Mailpit; in production it
 * is null without SMTP_HOST, and a connection that is not TLS from the start must upgrade with STARTTLS.
 */
export function resolveMailSettings(env: MailEnv): IMailSettings | null {
  const production = env.NODE_ENV === "production";
  if (!env.SMTP_HOST && production) return null;
  const defaultPort = !env.SMTP_HOST
    ? DEV_SMTP_PORT
    : env.SMTP_SECURE
      ? SMTP_SECURE_PORT
      : SMTP_SUBMISSION_PORT;
  return {
    from: env.MAIL_FROM ?? DEV_MAIL_FROM,
    transport: {
      host: env.SMTP_HOST ?? DEV_SMTP_HOST,
      port: env.SMTP_PORT ?? defaultPort,
      secure: env.SMTP_SECURE,
      requireTLS: production && !env.SMTP_SECURE,
      auth:
        env.SMTP_USER && env.SMTP_PASSWORD
          ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD }
          : undefined,
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
    },
  };
}

/**
 * Escapes text for use inside HTML content and double-quoted attributes.
 */
export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Describes a delivery failure without the message or the addresses, which nodemailer puts in its errors.
 */
export function describeMailError(error: unknown): string {
  if (typeof error !== "object" || error === null) return "erro desconhecido";
  const details = ["code", "responseCode", "command"]
    .map((key) => Reflect.get(error, key) as unknown)
    .filter((value) => typeof value === "string" || typeof value === "number");
  return details.join(" ") || "erro desconhecido";
}
