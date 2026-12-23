import { createFolderTree } from "@/core/models/folderTree";

import type { IJournalFolderModels } from "./journalFolder.types";

const { models, moveLeaf } = createFolderTree({
  folderTable: "journal_folders",
  leafTable: "journal_documents",
  leafTieBreak: "name",
  touchesLeaf: true,
});

const moveDocument: IJournalFolderModels["moveDocument"] = async (id, folderId, index) => {
  if (!(await moveLeaf(id, folderId, index))) throw new Error(`O documento ${id} não existe`);
};

export const journalFolderModels: IJournalFolderModels = { ...models, moveDocument };
