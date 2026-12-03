import type { z } from "zod";

import type {
  JOURNAL_AUDIENCES,
  JOURNAL_LIBRARY_ITEM_KINDS,
  createJournalDocumentInputSchema,
  journalDocumentSchema,
  journalImageSchema,
  journalLibrarySchema,
  journalRevealSchema,
  journalRevealedSchema,
  journalSummarySchema,
  moveJournalItemInputSchema,
  setJournalAccessInputSchema,
  updateJournalDocumentInputSchema,
} from "./journal.schemas";

export type IJournalSummary = z.infer<typeof journalSummarySchema>;

export type IJournalImage = z.infer<typeof journalImageSchema>;

export type IJournalDocument = z.infer<typeof journalDocumentSchema>;

export type IJournalLibrary = z.infer<typeof journalLibrarySchema>;

export type ICreateJournalDocumentInput = z.input<typeof createJournalDocumentInputSchema>;

export type IUpdateJournalDocumentInput = z.infer<typeof updateJournalDocumentInputSchema>;

export type ISetJournalAccessInput = z.infer<typeof setJournalAccessInputSchema>;

export type IMoveJournalItemInput = z.infer<typeof moveJournalItemInputSchema>;

export type IJournalRevealRequest = z.input<typeof journalRevealSchema>;

export type IJournalRevealed = z.infer<typeof journalRevealedSchema>;

export type JournalAudience = (typeof JOURNAL_AUDIENCES)[number];

/** What changed in the journal for the receiving account (it fetches only what it shows). */
export interface IJournalChangedEvent {
  /** Documents whose content, image or access changed (open readers of them fetch again). */
  documentIds: string[];
  /** The tree changed (a document's name, image, place or access, or a folder): the tree fetches again. */
  tree: boolean;
}

export type JournalLibraryItemKind = (typeof JOURNAL_LIBRARY_ITEM_KINDS)[number];
