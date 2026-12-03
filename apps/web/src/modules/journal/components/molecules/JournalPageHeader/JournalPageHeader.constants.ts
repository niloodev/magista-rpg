import { BUTTON_SHAPES, BUTTON_SIZES, BUTTON_VARIANTS } from "@/shared/components/atoms";

export const TABLE_PATH = "/mesa";

/** "Voltar para a mesa" is a link drawn as a secondary small button. */
export const BACK_LINK_CLASSES = `magista-btn inline-flex shrink-0 items-center justify-center gap-2 font-serif uppercase ${BUTTON_SHAPES.cut} ${BUTTON_SIZES.sm} ${BUTTON_VARIANTS.secondary}`;

export const JOURNAL_PAGE_TEXTS = {
  micro: "Mesa",
  description: "Cartas, mapas e anotações que o grupo encontrou.",
  backToTable: "Voltar para a mesa",
} as const;
