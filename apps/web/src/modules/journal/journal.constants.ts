/** Route of the Arena (documents can open in floating windows there). */
export const ARENA_ROUTE = "/arena";

/** Route of the Jornal page. */
export const JOURNAL_ROUTE = "/mesa/jornal";

/** Popout windows (`/janela/...`) never open the spotlight: the main tab already does. */
export const POPOUT_ROUTE_PREFIX = "/janela/";

export const JOURNAL_FOLDERS_STORAGE_KEY = "magista:journal:folders";

/** Skeleton hint (`magista-hints` cookie): rows at the first level of the tree on the last visit. */
export const JOURNAL_HINT_KEY = "j";

export const JOURNAL_TEXTS = {
  title: "Jornal",
  search: "Buscar documento",
  searchLabel: "Buscar documento pelo nome",
  results: (count: number) =>
    count === 0
      ? "Nenhum documento encontrado."
      : count === 1
        ? "1 documento encontrado"
        : `${count} documentos encontrados`,
  newDocument: "Novo documento",
  newFolder: "Nova pasta",
  newDocumentHere: "Novo documento aqui",
  newFolderHere: "Nova pasta aqui",
  open: "Abrir",
  edit: "Editar",
  access: "Quem vê",
  reveal: "Revelar",
  rename: "Renomear",
  remove: "Excluir",
  create: "Criar",
  save: "Salvar",
  cancel: "Cancelar",
  close: "Fechar",
  retry: "Tentar de novo",
  documentName: "Título",
  folderName: "Nome da pasta",
  nameRequired: "Informe um título.",
  folderNameRequired: "Informe o nome da pasta.",
  image: "Imagem",
  imageHint: "A carta, o mapa ou o desenho que os jogadores encontraram (opcional).",
  body: "Texto",
  bodyHint: "Parágrafos separados por uma linha em branco; **negrito** entre dois asteriscos.",
  gmNotes: "Notas do Mestre",
  gmNotesHint: "Só você vê.",
  editTitle: "Editar documento",
  accessTitle: (name: string) => `Quem vê ${name}`,
  accessDescription: "Os jogadores marcados veem o documento no Jornal deles.",
  everyone: "Todos os jogadores",
  everyoneHint: "Também vale para contas criadas depois.",
  players: "Jogadores que veem",
  noPlayers: "Nenhuma conta de jogador ainda.",
  saveAccess: "Salvar acesso",
  revealTitle: (name: string) => `Revelar ${name}`,
  revealDescription:
    "O documento abre em destaque para quem você escolher e passa a ficar no Jornal dessas pessoas.",
  revealTable: "Toda a mesa",
  revealGrant: "Revelar também dá acesso ao documento (quem já via continua vendo).",
  pickPlayer: "Escolha ao menos um jogador ou marque Toda a mesa.",
  revealed: "Documento revelado.",
  deleteDocumentTitle: (name: string) => `Excluir ${name}?`,
  deleteDocumentMessage: "O documento some do Jornal de todos. A imagem continua na biblioteca.",
  deleteFolderTitle: (name: string) => `Excluir a pasta ${name}?`,
  deleteFolderMessage: "O conteúdo da pasta sobe para a pasta de cima.",
  documentActions: (name: string) => `Ações de ${name}`,
  openDocument: (name: string) => `Abrir ${name}`,
  emptyGm: "Nenhum documento ainda. Crie o primeiro com Novo documento.",
  emptyPlayer: "Nenhum documento por enquanto. O Mestre revela o que vocês encontrarem.",
  sharedAll: "Todos",
  sharedSome: (count: number) => (count === 1 ? "1 jogador" : `${count} jogadores`),
  onlyGm: "Só você",
  summary: (documents: number, folders: number) =>
    [
      documents === 1 ? "1 documento" : `${documents} documentos`,
      ...(folders > 0 ? [folders === 1 ? "1 pasta" : `${folders} pastas`] : []),
    ].join(" · "),
  noText: "Sem texto.",
  revealedByGm: "Revelado pelo Mestre",
  openInWindow: "Abrir em janela",
  viewImage: "Ver imagem inteira",
  windowTitle: (name: string) => `Documento: ${name}`,
  closeWindow: (name: string) => `Fechar ${name}`,
  pickDocument: "Escolha um documento para ler.",
  back: "Voltar ao Jornal",
  backToTable: "Mesa",
  offline: "Sem conexão com a mesa. Tente de novo em instantes.",
  notFound: "Este documento não está mais disponível.",
  dismiss: "Fechar aviso",
} as const;

export const JOURNAL_TREE_LABELS = {
  list: "Pastas e documentos",
  rootIdle: "Todos os documentos",
  rootDragging: "Solte aqui para tirar da pasta (raiz)",
  emptyFolder: "Pasta vazia. Arraste documentos para cá.",
  moveFolder: (name: string) => `Mover pasta ${name}`,
  moveLeaf: (name: string) => `Mover documento ${name}`,
  folderActions: (name: string) => `Ações da pasta ${name}`,
};

/** Floating document windows of the Arena: same frame and cascade as the sheet windows, a little narrower. */
export const JOURNAL_WINDOW_LAYOUT = {
  gap: 24,
  top: 96,
  minTop: 56,
  cascade: 32,
  width: 520,
  bottomGap: 88,
  zBase: 40,
  max: 4,
  storagePrefix: "magista-journal-window:",
} as const;

export const JOURNAL_WINDOW_MIN_SIZE = { width: 340, height: 320 } as const;

export const JOURNAL_ACCOUNT_SKELETON_ROWS = 3;

export const JOURNAL_SKELETON_LABEL = "Carregando o Jornal";

export const JOURNAL_DOCUMENT_SKELETON_LABEL = "Carregando o documento";

/** Rows of the tree skeleton when this device has no hint yet. */
export const JOURNAL_SKELETON_DEFAULT_ROWS = 3;

/** Most rows the tree skeleton draws (and the hint keeps). */
export const JOURNAL_SKELETON_MAX_ROWS = 12;

export const JOURNAL_SKELETON_SAMPLE = "Documento de exemplo";

/** Lines of text in the document skeleton (lengths of sample text). */
export const JOURNAL_DOCUMENT_SKELETON_LINES = [64, 58, 70, 40] as const;

/**
 * "Novo documento" and "Nova pasta" side by side: the labels never wrap; when both do not fit on one line, the
 * second goes to a line of its own, full width.
 */
export const JOURNAL_ACTIONS_ROW = "flex flex-wrap gap-2";

export const JOURNAL_ACTION_BUTTON = "shrink-0 grow whitespace-nowrap";

/** Journal changes closer than this are fetched once (a save that also links an image sends two). */
export const JOURNAL_RELOAD_DEBOUNCE_MS = 150;
