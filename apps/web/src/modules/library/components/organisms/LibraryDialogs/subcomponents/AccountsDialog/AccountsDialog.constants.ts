import { ACCOUNT_LOGIN_MIN_LENGTH } from "@magista/shared";

export const ACCOUNT_FIELD_ERRORS = {
  login: `Informe um login com pelo menos ${ACCOUNT_LOGIN_MIN_LENGTH} caracteres.`,
  email: "Informe um e-mail válido.",
  password: "A senha precisa ter pelo menos 10 caracteres (ou deixe em branco).",
} as const;

export const COPY_FEEDBACK_MS = 2000;

export const CREDENTIAL_TEXTS = {
  copyFailed: "Não deu para copiar neste navegador. Anote o login e a senha antes de sair.",
  created: "Conta criada",
  confirmationSent: "O link para confirmar o e-mail já foi enviado ao jogador.",
  confirmationFailed:
    "O link de confirmação não saiu. O jogador pode pedir outro no Perfil quando o envio voltar.",
  reset: "Senha nova gerada",
  resetNote: "A senha antiga não vale mais e a conta saiu de todos os aparelhos.",
} as const;

export const RESET_TEXTS = {
  action: (login: string) => `Gerar nova senha para ${login}`,
  title: (login: string) => `Gerar nova senha para ${login}?`,
  message:
    "A senha atual deixa de valer agora e a conta sai de todos os aparelhos. A senha nova aparece aqui uma única vez, para você passar ao jogador.",
  confirm: "Gerar senha",
} as const;
