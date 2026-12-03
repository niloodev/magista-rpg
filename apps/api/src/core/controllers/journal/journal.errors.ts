export const journalErrors = {
  gmOnly: "Somente o Mestre pode fazer isso.",
  documentNotFound: "Documento não encontrado.",
  folderNotFound: "Pasta não encontrada.",
  invalidName: "Informe um nome de até 80 caracteres.",
  invalidFolderName: "Informe um nome de pasta de até 60 caracteres.",
  invalidDocument: "Revise o documento: nome de até 80 caracteres e textos de até 20000.",
  invalidAccess: "Escolha apenas contas de jogador.",
  invalidReveal: "Escolha o documento e quem vai vê-lo.",
  invalidMove: "Posição inválida.",
  invalidFolderMove: "Uma pasta não pode ir para dentro dela mesma.",
  imageNotFound: "Imagem não encontrada na biblioteca.",
  imageTooBig: "A imagem passa de 16384 px de lado ou de 64 megapixels.",
  unexpected: "Não foi possível acessar o Jornal agora. Tente novamente.",
} as const;

type JournalErrorKey = keyof typeof journalErrors;

export type JournalError = (typeof journalErrors)[JournalErrorKey];
