export const showcaseErrors = {
  gmOnly: "Somente o Mestre pode mostrar imagens à mesa.",
  invalidRequest: "Escolha uma imagem e quem vai vê-la.",
  imageNotFound: "Imagem não encontrada na biblioteca.",
  accountNotFound: "Uma das contas escolhidas não existe ou não é de jogador.",
  notActive: "Essa imagem já não está sendo mostrada.",
  unexpected: "Não foi possível mostrar a imagem agora. Tente novamente.",
} as const;

type ShowcaseErrorKey = keyof typeof showcaseErrors;

export type ShowcaseError = (typeof showcaseErrors)[ShowcaseErrorKey];
