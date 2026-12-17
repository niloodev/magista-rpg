export const accountEmailErrors = {
  invalidEmail: "Informe um e-mail válido.",
  invalidEmailChange: "Informe a senha atual e um e-mail válido.",
  wrongPassword: "Senha atual incorreta.",
  emailTaken: "Este e-mail já está em uso por outra conta.",
  emailUnchanged: "Este já é o e-mail confirmado da sua conta.",
  nothingToConfirm: "Não há e-mail esperando confirmação.",
  invalidLink: "Este link não vale mais. Peça um novo.",
  invalidNewPassword: "A nova senha precisa ter pelo menos 10 caracteres.",
  accountNotFound: "Conta não encontrada.",
  mailFailed: "Não foi possível enviar o link agora. Tente de novo mais tarde ou avise o Mestre.",
  mailDisabled: "A recuperação por e-mail está desligada. Peça uma senha nova ao Mestre.",
  unexpected: "Não foi possível concluir agora. Tente novamente.",
} as const;

type AccountEmailErrorKey = keyof typeof accountEmailErrors;

export type AccountEmailError = (typeof accountEmailErrors)[AccountEmailErrorKey];
