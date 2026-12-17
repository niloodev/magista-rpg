import { PASSWORD_RESET_TTL_MINUTES } from "@magista/shared";

export const FORGOT_PASSWORD_COPY = {
  title: "Recuperar senha",
  description: "Informe o e-mail da sua conta para receber o link de redefinição.",
  email: "E-mail",
  emailPlaceholder: "voce@exemplo.com",
  submit: "Enviar link",
  submitting: "Enviando...",
  sentTitle: "Confira seu e-mail",
  sentHelp: `O link vale por ${PASSWORD_RESET_TTL_MINUTES} minutos. Se não chegar, veja o spam ou peça uma senha nova ao Mestre.`,
  invalidEmail: "Informe um e-mail válido.",
} as const;
