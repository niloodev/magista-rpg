import { ACCOUNT_PASSWORD_MIN_LENGTH } from "@magista/shared";

import { FORGOT_PASSWORD_PATH } from "@/modules/auth/auth.constants";

export const RESET_PASSWORD_COPY = {
  title: "Criar nova senha",
  description: "Ao salvar, todas as sessões abertas desta conta serão encerradas.",
  next: "Nova senha",
  hint: `Mínimo de ${ACCOUNT_PASSWORD_MIN_LENGTH} caracteres.`,
  confirm: "Confirmar nova senha",
  submit: "Salvar senha",
  submitting: "Salvando...",
  doneTitle: "Senha redefinida",
  doneDescription: "Entre na mesa com a nova senha.",
  doneLink: "Ir para o login",
  invalidTitle: "Link inválido",
  invalidDescription: "Este link não vale mais ou está incompleto. Peça um novo para continuar.",
} as const;

export const RESET_PASSWORD_ERRORS = {
  tooShort: `A nova senha precisa ter pelo menos ${ACCOUNT_PASSWORD_MIN_LENGTH} caracteres.`,
  mismatch: "A confirmação não bate com a nova senha.",
} as const;

export const NEW_LINK = { href: FORGOT_PASSWORD_PATH, label: "Pedir novo link" } as const;
