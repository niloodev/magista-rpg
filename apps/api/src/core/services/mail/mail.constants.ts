/** Mailpit of docker-compose, used outside production when SMTP_HOST is not set. */
export const DEV_SMTP_HOST = "127.0.0.1";

export const DEV_SMTP_PORT = 1025;

export const DEV_MAIL_FROM = "Magista <nao-responda@magista.test>";

export const SMTP_SECURE_PORT = 465;

export const SMTP_SUBMISSION_PORT = 587;

export const SMTP_TIMEOUT_MS = 15_000;

export const MAIL_NOT_CONFIGURED = "E-mail não configurado: defina SMTP_HOST e MAIL_FROM.";
