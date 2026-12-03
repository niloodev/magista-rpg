import type { IJournalImage } from "@magista/shared";

/** A stored document as the tree shows it (no text): who sees it, name, place and image. */
export interface IJournalSummaryRecord {
  id: string;
  name: string;
  folderId: string | null;
  position: number;
  imageKey: string | null;
  thumbUrl: string | null;
  sharedWithAll: boolean;
  accountIds: string[];
}

/** A stored document with everything (GM view); the controller trims it for players. */
export interface IJournalRecord {
  id: string;
  name: string;
  folderId: string | null;
  position: number;
  imageKey: string | null;
  thumbUrl: string | null;
  body: string;
  gmNotes: string;
  sharedWithAll: boolean;
  accountIds: string[];
  updatedAt: string;
}

/** A document with its image measured (for reading it). */
export interface IJournalRecordWithImage extends IJournalRecord {
  image: IJournalImage | null;
}

/** Who saw a document before a change (to tell the right accounts that it changed). */
export interface IJournalAudience {
  sharedWithAll: boolean;
  accountIds: string[];
}

export interface IJournalSummaryRow {
  id: string;
  name: string;
  folderId: string | null;
  position: number;
  imageKey: string | null;
  sharedWithAll: boolean;
  access: { accountId: string }[];
}

export interface IJournalDocumentRow {
  id: string;
  name: string;
  folderId: string | null;
  position: number;
  imageKey: string | null;
  body: string;
  gmNotes: string;
  sharedWithAll: boolean;
  updatedAt: Date;
  access: { accountId: string }[];
}

export interface IJournalDocumentModels {
  /** Every document (GM), without the text. */
  list: () => Promise<IJournalSummaryRecord[]>;
  /** Documents shared with every player or granted to this account, without the text. */
  listVisibleFor: (accountId: string) => Promise<IJournalSummaryRecord[]>;
  findById: (id: string) => Promise<IJournalRecordWithImage | null>;
  exists: (id: string) => Promise<boolean>;
  /** Appends a document after the others of its folder. */
  create: (input: {
    name: string;
    folderId: string | null;
    body: string;
    gmNotes: string;
  }) => Promise<IJournalRecord>;
  update: (
    id: string,
    patch: { name?: string; body?: string; gmNotes?: string },
  ) => Promise<IJournalRecord | null>;
  /** Points the document to an image (or none); returns the key it had. */
  setImageKey: (
    id: string,
    key: string | null,
  ) => Promise<{ document: IJournalRecord; previousKey: string | null } | null>;
  /** Deletes it; returns who saw it and its image key, or null when missing. */
  remove: (id: string) => Promise<(IJournalAudience & { imageKey: string | null }) | null>;
  /** Replaces who sees it; returns the document and who saw it before. */
  setAccess: (
    id: string,
    all: boolean,
    accountIds: string[],
  ) => Promise<{ document: IJournalRecord; previous: IJournalAudience } | null>;
  /** Adds to who sees it (null: every player); never takes access away. */
  grant: (
    id: string,
    accountIds: string[] | null,
  ) => Promise<{ document: IJournalRecordWithImage; previous: IJournalAudience } | null>;
}
