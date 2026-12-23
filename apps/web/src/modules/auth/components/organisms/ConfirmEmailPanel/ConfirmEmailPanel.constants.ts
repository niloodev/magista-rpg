import { TABLE_ROUTE } from "@/shared/routes";

export const CONFIRM_EMAIL_COPY = {
  title: "Confirmar e-mail",
  description: "Confirme para poder recuperar a senha da sua conta por este e-mail.",
  submit: "Confirmar e-mail",
  submitting: "Confirmando...",
  doneTitle: "E-mail confirmado",
  doneDescription: "Agora você pode recuperar a senha por este e-mail.",
  invalidTitle: "Link inválido",
  invalidDescription: "Este link não vale mais ou está incompleto. Peça outro no Perfil, na mesa.",
} as const;

export const TABLE_LINK = { href: TABLE_ROUTE, label: "Ir para a mesa" } as const;
