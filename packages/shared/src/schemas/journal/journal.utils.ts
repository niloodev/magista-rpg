import type { IFolder } from "../library/library.types";

/**
 * Folders a player may see: only the ones that hold (at any depth) a document visible to them, so the name of a
 * folder with nothing shared yet never reaches the table.
 */
export function visibleJournalFolders(
  folders: IFolder[],
  documents: { folderId: string | null }[],
): IFolder[] {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const kept = new Set<string>();
  for (const document of documents) {
    let current = document.folderId ? byId.get(document.folderId) : undefined;
    while (current && !kept.has(current.id)) {
      kept.add(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
  }
  return folders.filter((folder) => kept.has(folder.id));
}

/**
 * Whether an account sees a document: every player when it is shared with all, else only the listed accounts.
 */
export function canSeeJournalDocument(
  document: { sharedWithAll: boolean; accountIds: string[] },
  accountId: string,
): boolean {
  return document.sharedWithAll || document.accountIds.includes(accountId);
}
