export const SHEET_TABS_ID = "sheet";

export const UNSAVED_ACTION_ERROR =
  "Não foi possível salvar suas últimas alterações, então a ação não foi feita. Tente salvar de novo.";

export const ABILITY_EMPTY_HINTS = {
  abilities: "Ataques, magias e ações do personagem. Cada uma guarda o dado e rola direto na mesa.",
  innerRealm:
    "O que o personagem manifesta do próprio Reino Interior. Funciona como as habilidades, com dado e rolagem.",
} as const;

export const SHEET_LOAD_TEXTS = {
  back: "Voltar para a mesa",
  closeWindow: "Fechar janela",
} as const;

/** Title of the browser tab once the sheet is in: tells apart several open sheets. */
export const sheetTabTitle = (name: string) => `${name} · Magista`;

export const SHEET_RETRY_LABEL = "Tentar de novo";
