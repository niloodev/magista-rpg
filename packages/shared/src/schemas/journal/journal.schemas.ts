import { z } from "zod";

import { folderSchema } from "../library/library.schemas";

export const JOURNAL_NAME_MAX_LENGTH = 80;

/** Longest text of a document (and of the GM notes). */
export const JOURNAL_TEXT_MAX_LENGTH = 20_000;

/** Most player accounts one access list (or reveal) names. */
export const JOURNAL_AUDIENCE_MAX = 200;

export const JOURNAL_LIBRARY_ITEM_KINDS = ["folder", "document"] as const;

export const JOURNAL_AUDIENCES = ["table", "some"] as const;

export const journalIdSchema = z.uuid();

const journalNameSchema = z.string().trim().min(1).max(JOURNAL_NAME_MAX_LENGTH);

const journalTextSchema = z.string().max(JOURNAL_TEXT_MAX_LENGTH);

const audienceSchema = z.array(z.uuid()).max(JOURNAL_AUDIENCE_MAX);

/** A document in the journal tree (no text). `sharedWithAll` and `accountIds` only go to the GM. */
export const journalSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  folderId: z.string().nullable(),
  position: z.number().int(),
  thumbUrl: z.string().nullable(),
  sharedWithAll: z.boolean().optional(),
  accountIds: z.array(z.string()).optional(),
});

export const journalImageSchema = z.object({
  url: z.string(),
  thumbUrl: z.string().nullable(),
  /** Lighter version for large images (null when the original is small enough). */
  displayUrl: z.string().nullable(),
  width: z.number().int(),
  height: z.number().int(),
});

/** A whole document. `gmNotes` only goes to the GM. */
export const journalDocumentSchema = journalSummarySchema.extend({
  body: z.string(),
  image: journalImageSchema.nullable(),
  gmNotes: z.string().optional(),
  updatedAt: z.string(),
});

export const journalLibrarySchema = z.object({
  folders: z.array(folderSchema),
  documents: z.array(journalSummarySchema),
});

export const createJournalDocumentInputSchema = z.object({
  name: journalNameSchema,
  folderId: journalIdSchema.nullable().default(null),
  body: journalTextSchema.default(""),
  gmNotes: journalTextSchema.default(""),
});

export const updateJournalDocumentInputSchema = z
  .object({
    name: journalNameSchema,
    body: journalTextSchema,
    gmNotes: journalTextSchema,
  })
  .partial();

/** Who sees a document: every player (also accounts made later) and/or the chosen ones. */
export const setJournalAccessInputSchema = z.object({
  all: z.boolean(),
  accountIds: audienceSchema,
});

export const moveJournalItemInputSchema = z.object({
  kind: z.enum(JOURNAL_LIBRARY_ITEM_KINDS),
  id: journalIdSchema,
  parentId: journalIdSchema.nullable(),
  index: z.number().int().min(0).max(10_000),
});

/** Reveals a document: to the whole table (null) or to some players. Revealing also grants access. */
export const journalRevealSchema = z.object({
  documentId: journalIdSchema,
  accountIds: audienceSchema.min(1).nullable().default(null),
});

/** What the players who got a reveal receive. */
export const journalRevealedSchema = z.object({
  document: journalDocumentSchema,
  audience: z.enum(JOURNAL_AUDIENCES),
  revealedAt: z.string(),
});
