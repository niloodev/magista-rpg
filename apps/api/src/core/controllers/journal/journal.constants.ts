import type { IJournalChange } from "./journal.types";

export const JOURNAL_CARD_AUTHOR = "Mestre";

export const JOURNAL_CARD_SUBTITLES = {
  table: "Documento revelado à mesa",
  some: "Documento revelado a alguns jogadores",
} as const;

/** Change that only the GM tabs need to hear about. */
export const GM_ONLY_CHANGE: IJournalChange = {
  all: false,
  accountIds: [],
  documentIds: [],
  tree: true,
};

/** Change every account may need (the tree order or a folder name). */
export const TABLE_CHANGE: IJournalChange = {
  all: true,
  accountIds: [],
  documentIds: [],
  tree: true,
};
