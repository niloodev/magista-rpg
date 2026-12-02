export const imageLibraryErrors = {
  gmOnly: "Somente o Mestre pode fazer isso.",
  imageMissing: "Escolha uma imagem para enviar.",
  imageInvalid: "Envie uma imagem PNG, JPG, WEBP ou GIF.",
  imageTooLarge: "A imagem passa do limite de 60 MB.",
  imageTooBig: "A imagem passa de 16384 px de lado ou de 64 megapixels. Reduza e envie de novo.",
  imageNotFound: "Imagem não encontrada na biblioteca.",
  folderNotFound: "Pasta não encontrada.",
  invalidName: "Informe um nome de até 80 caracteres.",
  invalidFolderName: "Informe um nome de até 60 caracteres.",
  invalidMove: "Posição inválida.",
  invalidFolderMove: "Uma pasta não pode ir para dentro dela mesma.",
  inUse: "Esta imagem está em uso. Troque-a nos lugares listados antes de excluir.",
  recentlyLinked: "Esta imagem acabou de ser usada. Tente excluir de novo em alguns segundos.",
  showcasing: "Esta imagem está sendo mostrada aos jogadores. Pare de mostrar antes de excluir.",
  unexpected: "Não foi possível acessar a biblioteca de imagens agora. Tente novamente.",
} as const;

type ImageLibraryErrorKey = keyof typeof imageLibraryErrors;

export type ImageLibraryError = (typeof imageLibraryErrors)[ImageLibraryErrorKey];
