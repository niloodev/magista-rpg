import { moveLibraryItemInputSchema } from "@magista/shared";

import { characterModels } from "@/core/models/character";
import { folderModels } from "@/core/models/folder";

import { createFolderActions } from "../folderActions";
import { libraryErrors } from "./library.errors";
import type { ILibraryController, ILibraryControllerDeps } from "./library.types";

/**
 * Builds the library controller: GM-only folders (nested) and manual ordering of folders and characters.
 */
export function createLibraryController({
  folders,
  characters,
}: ILibraryControllerDeps): ILibraryController {
  const failed = (action: string, error: unknown) => {
    console.error(`${action} failed:`, error);
    return { error: libraryErrors.unexpected };
  };

  const listFolders: ILibraryController["listFolders"] = async (viewer) => {
    if (viewer.role !== "GM") return { error: libraryErrors.gmOnly };
    try {
      return { message: "Pastas carregadas", payload: await folders.list() };
    } catch (error) {
      return failed("listFolders", error);
    }
  };

  const actions = createFolderActions({
    folders,
    errors: { ...libraryErrors, invalidFolderMove: libraryErrors.cycle },
    moveSchema: moveLibraryItemInputSchema,
    moveLeaf: async (id, parentId, index) => {
      if (!(await characters.exists(id))) return libraryErrors.characterNotFound;
      await folders.moveCharacter(id, parentId, index);
      return null;
    },
    failed,
  });

  return { listFolders, ...actions };
}

export const libraryController = createLibraryController({
  folders: folderModels,
  characters: characterModels,
});
