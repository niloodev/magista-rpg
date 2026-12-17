import type SMTPTransport from "nodemailer/lib/smtp-transport";

import type { IEnv } from "@/core/services/env";

export interface IMailContent {
  subject: string;
  text: string;
  html: string;
}

export interface IMailMessage extends IMailContent {
  to: string;
}

export interface IMailBody {
  subject: string;
  title: string;
  paragraphs: string[];
  action?: { label: string; url: string };
  footer: string;
}

export type MailEnv = Pick<
  IEnv,
  | "NODE_ENV"
  | "SMTP_HOST"
  | "SMTP_PORT"
  | "SMTP_SECURE"
  | "SMTP_USER"
  | "SMTP_PASSWORD"
  | "MAIL_FROM"
>;

export interface IMailSettings {
  transport: SMTPTransport.Options;
  from: string;
}
