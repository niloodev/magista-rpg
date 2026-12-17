export const importerErrors = {
  invalidExport: "Arquivo do Roll20 inválido.",
  loginTaken: "Já existe uma conta de Mestre com este nome.",
  emailRequired:
    "A conta ainda não existe: informe o e-mail dela no arquivo de --emails (login,e-mail).",
  emailTaken: "O login ou o e-mail já está em uso por outra conta.",
  mediaFailed: "Personagem importado, mas não foi possível copiar a imagem.",
  nameTooLong: "Login longo demais (o nome do personagem ou a conta escolhida).",
  unexpected: "Falha inesperada ao importar o personagem.",
} as const;

type ImporterErrorKey = keyof typeof importerErrors;

export type ImporterError = (typeof importerErrors)[ImporterErrorKey];
