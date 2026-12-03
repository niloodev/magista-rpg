import type { APIRequestContext } from "@playwright/test";

import { payloadOf } from "./api";

interface JournalLibrary {
  folders: { id: string; name: string }[];
  documents: { id: string; name: string }[];
}

/**
 * Creates a journal document through the GM API (optionally inside a folder).
 */
export async function createJournalDocument(
  gm: APIRequestContext,
  input: { name: string; body?: string; gmNotes?: string; folderId?: string | null },
): Promise<{ id: string; name: string }> {
  return payloadOf(await gm.post("/journal", { data: input }));
}

export async function createJournalFolder(
  gm: APIRequestContext,
  name: string,
): Promise<{ id: string; name: string }> {
  return payloadOf(await gm.post("/journal/folders", { data: { name, parentId: null } }));
}

/**
 * Deletes the journal documents and folders whose names start with the prefix.
 */
export async function cleanJournal(gm: APIRequestContext, prefix: string): Promise<void> {
  const library = await payloadOf<JournalLibrary>(await gm.get("/journal"));
  for (const document of library.documents.filter((entry) => entry.name.startsWith(prefix)))
    await gm.delete(`/journal/${document.id}`);
  for (const folder of library.folders.filter((entry) => entry.name.startsWith(prefix)))
    await gm.delete(`/journal/folders/${folder.id}`);
}
