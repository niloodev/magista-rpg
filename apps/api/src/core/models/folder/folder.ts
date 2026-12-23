import { createFolderTree } from "@/core/models/folderTree";

import type { IFolderModels } from "./folder.types";

const { models, moveLeaf } = createFolderTree({
  folderTable: "character_folders",
  leafTable: "characters",
  leafTieBreak: "name",
  touchesLeaf: false,
});

const moveCharacter: IFolderModels["moveCharacter"] = async (id, folderId, index) => {
  if (!(await moveLeaf(id, folderId, index))) throw new Error(`O personagem ${id} não existe`);
};

export const folderModels: IFolderModels = { ...models, moveCharacter };
