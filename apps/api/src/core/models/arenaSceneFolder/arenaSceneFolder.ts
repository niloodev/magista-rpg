import { createFolderTree } from "@/core/models/folderTree";

import type { IArenaSceneFolderModels } from "./arenaSceneFolder.types";

const { models, moveLeaf } = createFolderTree({
  folderTable: "arena_scene_folders",
  leafTable: "arena_scenes",
  leafTieBreak: "name",
  touchesLeaf: true,
});

const moveScene: IArenaSceneFolderModels["moveScene"] = async (id, folderId, index) => {
  if (!(await moveLeaf(id, folderId, index))) throw new Error(`A cena ${id} não existe`);
};

export const arenaSceneFolderModels: IArenaSceneFolderModels = { ...models, moveScene };
