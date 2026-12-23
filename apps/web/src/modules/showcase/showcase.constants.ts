export const SHOWCASE_ZOOM = { min: 1, max: 8, step: 1.4, double: 2.5, wheel: 0.0015 } as const;

export const SHOWCASE_TEXTS = {
  dialogTitle: "Mostrar aos jogadores",
  dialogDescription: "A imagem abre em tela cheia para quem você escolher; cada um fecha a sua.",
  titleLabel: "Título (opcional)",
  titleHint:
    "Aparece para os jogadores. Vazio, eles veem só a imagem (o nome do arquivo fica em segredo).",
  everyone: "Toda a mesa",
  players: "Jogadores que veem",
  noPlayers: "Nenhuma conta de jogador ainda.",
  pickPlayer: "Escolha ao menos um jogador ou marque Toda a mesa.",
  show: "Mostrar",
  cancel: "Cancelar",
  byGm: "Mostrada pelo Mestre",
  forYou: "Só para você e alguns jogadores",
  toTable: "Você está mostrando à mesa",
  toSome: "Você está mostrando a alguns jogadores",
  close: "Fechar imagem",
  zoomIn: "Aproximar",
  zoomOut: "Afastar",
  fit: "Ajustar à tela",
  viewerHint: "Role ou use + e - para dar zoom; arraste para mover; 0 ajusta; Esc fecha.",
  showing: "Mostrando",
  untitled: "Imagem sem título",
  reopen: "Ver de novo",
  stop: "Parar",
  /** Rest of the button label, only for screen readers when the bar is narrow. */
  stopScope: " para todos",
  stopped: "Imagem fechada para todos.",
  view: "Ver imagem",
  offline: "Sem conexão com a mesa. Tente de novo em instantes.",
} as const;

export const SHOWCASE_ACCOUNT_SKELETON_ROWS = 3;

/** Room the side panels of the page take on each edge, read by the GM's bar (`useShowcaseBarArea`). */
export const SHOWCASE_BAR_AREA_VARS = {
  left: "--magista-showcase-left",
  right: "--magista-showcase-right",
} as const;
