export const DOCUMENT_ORDER = [{ position: "asc" as const }, { name: "asc" as const }];

/** Columns of a document in the tree (no text) plus the accounts that may see it. */
export const SUMMARY_SELECT = {
  id: true,
  name: true,
  folderId: true,
  position: true,
  imageKey: true,
  sharedWithAll: true,
  access: { select: { accountId: true } },
} as const;

/** Columns of a document row plus the accounts that may see it. */
export const DOCUMENT_SELECT = {
  id: true,
  name: true,
  folderId: true,
  position: true,
  imageKey: true,
  body: true,
  gmNotes: true,
  sharedWithAll: true,
  updatedAt: true,
  access: { select: { accountId: true } },
} as const;
