import type { ImageUsageKind, ImageUse } from "@magista/shared";

import type { IconName } from "@/shared/components/atoms";

import type { ImageFilter } from "./images.types";

/** Images rendered per batch in a grid (the next batch comes when the end scrolls into view). */
export const IMAGE_GRID_BATCH = 60;

/** Uploads sent at the same time. */
export const IMAGE_UPLOAD_CONCURRENCY = 3;

/** Finished uploads leave the queue after this long. */
export const IMAGE_UPLOAD_DONE_MS = 4000;

/** Largest side of a full image shown as is in the details panel (bigger ones use the display version). */
export const IMAGE_VIEW_MAX_SIDE = 2560;

/** A list that arrived this recently is not fetched again when another view mounts. */
export const IMAGE_FRESH_MS = 60_000;

/** A list that arrived this recently is not fetched again when the socket (re)connects. */
export const IMAGE_RECONNECT_FRESH_MS = 5000;

/** Progress steps of an upload shown to the user (fewer re-renders than every browser event). */
export const IMAGE_UPLOAD_PROGRESS_STEP = 0.05;

/** Images of each folder drawn at first in the Arena tree (more with "Mostrar mais"). */
export const IMAGE_TREE_BATCH = 60;

/** Search results drawn at first in the Arena tab. */
export const IMAGE_SEARCH_BATCH = 40;

/** Wait after an `images:changed` before fetching again (a batch of uploads sends many). */
export const IMAGE_RELOAD_DEBOUNCE_MS = 400;

export const IMAGE_FOLDERS_STORAGE_KEY = "magista-image-folders";

export const IMAGE_PICKER_FOLDER_KEY = "magista-image-picker-folder";

export const IMAGE_LIBRARY_ROUTE = "/mesa/imagens";

export const IMAGE_UPLOAD_TOO_LARGE = "A imagem passa do limite de 60 MB.";

export const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";

export const IMAGE_FILTERS: { value: ImageFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "used", label: "Em uso" },
  { value: "unused", label: "Sem uso" },
];

export const IMAGE_USE_LABELS: Record<ImageUse, string> = {
  avatar: "avatar",
  art: "arte",
  figure: "token isométrico",
  token: "imagem do token",
  map: "mapa",
  journal: "imagem do documento",
};

export const IMAGE_TEXTS = {
  title: "Biblioteca de imagens",
  pageDescription:
    "Todas as imagens enviadas à mesa. Organize em pastas, mostre aos jogadores e reaproveite em fichas, cenas e tokens.",
  backToTable: "Voltar para a mesa",
  root: "Todas as imagens",
  upload: "Enviar imagens",
  newFolder: "Nova pasta",
  newFolderHere: "Nova pasta aqui",
  search: "Buscar imagem...",
  searchLabel: "Buscar imagem por nome",
  filters: "Filtrar imagens",
  results: (count: number) =>
    count === 1 ? "1 imagem encontrada" : `${count.toLocaleString("pt-BR")} imagens encontradas`,
  count: (count: number) => (count === 1 ? "1 imagem" : `${count.toLocaleString("pt-BR")} imagens`),
  folderSummary: (images: number, folders: number) => {
    const parts = [images === 1 ? "1 imagem" : `${images} imagens`];
    if (folders > 0) parts.push(folders === 1 ? "1 pasta" : `${folders} pastas`);
    return parts.join(" · ");
  },
  empty: "Nenhuma imagem ainda. Envie a primeira ou arraste arquivos para cá.",
  emptyFolder: "Pasta vazia. Envie imagens ou mova outras para cá.",
  noResults: "Nenhuma imagem encontrada.",
  inUse: "Em uso",
  dropHere: (folder: string) => `Solte para enviar para ${folder}`,
  uploadHint: "PNG, JPG, WEBP ou GIF, até 60 MB. As imagens são otimizadas ao enviar.",
  uploading: "Enviando imagens",
  uploadDone: "Enviada",
  uploadExisting: "Já estava na biblioteca",
  uploadFailed: "Falhou",
  dismissUpload: (name: string) => `Tirar ${name} da lista`,
  folderActions: (name: string) => `Ações da pasta ${name}`,
  imageActions: (name: string) => `Ações da imagem ${name}`,
  openFolder: (name: string) => `Abrir pasta ${name}`,
  showcase: "Mostrar aos jogadores",
  placeOnMap: "Colocar no mapa",
  openPage: "Abrir na biblioteca",
  openOriginal: "Abrir original",
  rename: "Renomear",
  move: "Mover",
  remove: "Excluir",
  cancel: "Cancelar",
  save: "Salvar",
  create: "Criar",
  imageName: "Nome da imagem",
  folderName: "Nome da pasta",
  nameRequired: "Informe um nome.",
  moveTitle: (count: number) => (count === 1 ? "Mover imagem" : `Mover ${count} imagens`),
  moveTo: "Pasta de destino",
  moveSubmit: "Mover",
  deleteImageTitle: (name: string) => `Excluir ${name}?`,
  deleteImageMessage:
    "A imagem é apagada da biblioteca e do armazenamento. Isso não pode ser desfeito.",
  deleteFolderTitle: (name: string) => `Excluir a pasta ${name}?`,
  deleteFolderMessage:
    "As imagens e subpastas dela vão para a pasta de cima. Nenhuma imagem é apagada.",
  usagesTitle: "Usada em",
  usagesLoading: "Procurando onde a imagem é usada...",
  inUseBlocked: "Esta imagem está em uso. Troque-a nos lugares abaixo antes de excluir.",
  details: "Detalhes da imagem",
  noSelection: "Escolha uma imagem para ver os detalhes.",
  dimensions: "Dimensões",
  size: "Tamanho",
  format: "Formato",
  uploadedAt: "Enviada em",
  folder: "Pasta",
  selected: (count: number) =>
    count === 1 ? "1 imagem selecionada" : `${count} imagens selecionadas`,
  clearSelection: "Limpar seleção",
  pickerTitle: (use: string) => `Escolher ${use} da biblioteca`,
  pickerDescription: "Toque ou clique numa imagem para escolher; duplo clique usa na hora.",
  usePicked: "Usar imagem",
  fromLibrary: "Escolher da biblioteca",
  pickedFromLibrary: (name: string) => `Da biblioteca: ${name}`,
  loadMore: "Carregando mais imagens",
  retry: "Tentar de novo",
  notice: "Fechar aviso",
  tokenHint: "Arraste uma imagem para o mapa para criar um token avulso com ela.",
  noScene: "Abra uma cena para colocar imagens no mapa.",
  showMore: "Mostrar mais imagens",
} as const;

export const IMAGE_TREE_LABELS = {
  list: "Pastas e imagens",
  rootIdle: "Todas as imagens",
  rootDragging: "Solte aqui para tirar da pasta (raiz)",
  emptyFolder: "Pasta vazia. Arraste imagens para cá.",
  moveFolder: (name: string) => `Mover pasta ${name}`,
  moveLeaf: (name: string) => `Mover imagem ${name}`,
  folderActions: (name: string) => `Ações da pasta ${name}`,
};

export const IMAGE_USAGE_ICONS: Record<ImageUsageKind, IconName> = {
  avatar: "user",
  art: "image",
  figure: "user",
  map: "map",
  token: "map-pin",
  journal: "book-open-text",
};

/** Sizes of the placeholder lines while the places that use an image load. */
export const IMAGE_USAGE_SKELETON_ROWS = [22, 30];
