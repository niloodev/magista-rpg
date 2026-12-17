import { ACCOUNT_LOGIN_MIN_LENGTH } from "@magista/shared";

export const ACCOUNT_FIELD_ERRORS = {
  login: `Informe um login com pelo menos ${ACCOUNT_LOGIN_MIN_LENGTH} caracteres.`,
  email: "Informe um e-mail válido.",
  password: "A senha precisa ter pelo menos 10 caracteres (ou deixe em branco).",
} as const;

export const COPY_FEEDBACK_MS = 2000;
