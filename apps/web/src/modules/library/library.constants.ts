import type { CharacterImageKind } from "@magista/shared";

import type { ImageFieldShape } from "@/shared/types";

import type { ILibraryShape } from "./library.types";

export const ROOT_FOLDER_LABEL = "Todas as fichas";

/** Data type of a sheet dragged out of a flat list (a player placing a token): the value is the sheet id. */
export const CHARACTER_DRAG_TYPE = "application/x-magista-character";

export const EXPANDED_STORAGE_KEY = "magista:library:expanded";

export const SEARCH_SHORTCUT = "/";

export const EMPTY_FOLDER_TEXT = "Pasta vazia. Arraste fichas para cá.";

export const LIBRARY_SHAPE_HINT_KEY = "l";

export const LIBRARY_SHAPE_MAX_ROWS = 40;

export const LIBRARY_SHAPE_MAX_LEVEL = 99;

export const LIBRARY_SHAPE_MAX_COUNT = 999;

export const LIBRARY_SHAPE_MAX_ACCESS = 8;

export const LIBRARY_SHAPE_MAX_TEXT = 40;

const DEFAULT_SUBTITLE = "Arcanista · Nível 5";

export const DEFAULT_LIBRARY_SHAPE: ILibraryShape = {
  tree: [0, 1, 2].map(() => ({
    kind: "character" as const,
    name: 12,
    subtitle: DEFAULT_SUBTITLE,
    access: [12],
  })),
  list: [
    { name: 12, subtitle: DEFAULT_SUBTITLE },
    { name: 12, subtitle: DEFAULT_SUBTITLE },
  ],
};

export const LIBRARY_TITLES = { gm: "Fichas da mesa", player: "Suas fichas" } as const;

export const SEARCH_PLACEHOLDER = "Buscar ficha pelo nome...";

/** The key that jumps to the search, drawn inside the field only where there is a mouse (and so a keyboard). */
export const SEARCH_KEY_CLASSES =
  "pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 border border-white/15 px-1.5 font-sans text-xs text-muted-strong pointer-fine:block";

/**
 * AVATAR (face token for small portraits and the Arena), ART (full artwork) and FIGURE (isometric Arena token)
 * fields of a character.
 */
export const CHARACTER_IMAGE_FIELDS: {
  kind: CharacterImageKind;
  label: string;
  description: string;
  shape: ImageFieldShape;
}[] = [
  {
    kind: "avatar",
    label: "Avatar",
    description: "Rosto em círculo, usado nos retratos da mesa e da biblioteca.",
    shape: "circle",
  },
  {
    kind: "art",
    label: "Arte",
    description: 'Arte completa do personagem, aberta em "Ver arte completa".',
    shape: "portrait",
  },
  {
    kind: "figure",
    label: "Token isométrico",
    description:
      "Variante do avatar para a Arena: imagem com fundo transparente, em qualquer proporção, desenhada inteira (sem círculo). Boa para mobs e monstros.",
    shape: "figure",
  },
];

/** Choice between the round avatar and the isometric figure for the character's tokens. */
export const TOKEN_STYLE_TEXTS = {
  legend: "Token na Arena",
  needsFigure: "Envie o token isométrico para usar este formato.",
  showName: "Mostrar nome do token no mapa",
  showNameHint:
    "Vale para os tokens desta ficha (os do mapa também). Desmarcado, os jogadores não veem o nome; cada token ainda pode mudar em Configurar.",
} as const;

/** Panel frame of the library inside a side bar (no own border, padding or blur). */
export const LIBRARY_SIDEBAR_FRAME =
  "border-0 bg-transparent p-0 backdrop-blur-none hover:border-0";
