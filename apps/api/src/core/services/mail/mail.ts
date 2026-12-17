import { createTransport, type Transporter } from "nodemailer";

import { getEnv } from "@/core/services/env";

import { MAIL_NOT_CONFIGURED } from "./mail.constants";
import type { IMailMessage } from "./mail.types";
import { describeMailError, resolveMailSettings } from "./mail.utils";

let cached: { transporter: Transporter; from: string } | null = null;

function getTransport() {
  if (cached) return cached;
  const settings = resolveMailSettings(getEnv());
  if (!settings) throw new Error(MAIL_NOT_CONFIGURED);
  cached = { transporter: createTransport(settings.transport), from: settings.from };
  return cached;
}

/**
 * Whether emails can be sent (always in development, through Mailpit; in production only with SMTP_HOST).
 */
export function isMailConfigured(): boolean {
  return resolveMailSettings(getEnv()) !== null;
}

/**
 * Sends one email over SMTP; rejects when the server refuses it or no SMTP server is configured.
 */
export async function sendMail({ to, subject, text, html }: IMailMessage): Promise<void> {
  const { transporter, from } = getTransport();
  await transporter.sendMail({ from, to, subject, text, html }).catch((error: unknown) => {
    throw new Error(`Envio de e-mail recusado: ${describeMailError(error)}`);
  });
}
