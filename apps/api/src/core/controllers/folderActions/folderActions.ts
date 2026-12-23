import {
  createFolderInputSchema,
  folderIdSchema,
  isSameOrDescendant,
  renameFolderInputSchema,
} from "@magista/shared";

import type { IFolderActions, IFolderActionsConfig } from "./folderActions.types";

/**
 * Creating, renaming, deleting and moving in a GM-only tree of folders: the same rules for the sheets, scenes,
 * images and journal, each with its own messages.
 */
export function createFolderActions<E extends string>({
  folders,
  errors,
  moveSchema,
  moveLeaf,
  failed,
}: IFolderActionsConfig<E>): IFolderActions<E> {
  const isId = (id: string) => folderIdSchema.safeParse(id).success;

  const createFolder: IFolderActions<E>["createFolder"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: errors.gmOnly };
    const parsed = createFolderInputSchema.safeParse(input);
    if (!parsed.success) return { error: errors.invalidName };
    const { name, parentId } = parsed.data;
    try {
      if (parentId && !(await folders.findById(parentId))) return { error: errors.folderNotFound };
      return { message: "Pasta criada", payload: await folders.create(name, parentId) };
    } catch (error) {
      return failed("createFolder", error);
    }
  };

  const renameFolder: IFolderActions<E>["renameFolder"] = async (viewer, id, input) => {
    if (viewer.role !== "GM") return { error: errors.gmOnly };
    if (!isId(id)) return { error: errors.folderNotFound };
    const parsed = renameFolderInputSchema.safeParse(input);
    if (!parsed.success) return { error: errors.invalidName };
    try {
      const folder = await folders.rename(id, parsed.data.name);
      return folder
        ? { message: "Pasta renomeada", payload: folder }
        : { error: errors.folderNotFound };
    } catch (error) {
      return failed("renameFolder", error);
    }
  };

  const deleteFolder: IFolderActions<E>["deleteFolder"] = async (viewer, id) => {
    if (viewer.role !== "GM") return { error: errors.gmOnly };
    if (!isId(id)) return { error: errors.folderNotFound };
    try {
      return (await folders.remove(id))
        ? { message: "Pasta excluída", payload: { id } }
        : { error: errors.folderNotFound };
    } catch (error) {
      return failed("deleteFolder", error);
    }
  };

  const moveFolder = async (id: string, parentId: string | null, index: number) => {
    const all = await folders.list();
    if (!all.some((folder) => folder.id === id)) return errors.folderNotFound;
    if (parentId && isSameOrDescendant(all, parentId, id)) return errors.invalidFolderMove;
    return (await folders.moveFolder(id, parentId, index)) ? null : errors.invalidFolderMove;
  };

  const moveItem: IFolderActions<E>["moveItem"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: errors.gmOnly };
    const parsed = moveSchema.safeParse(input);
    if (!parsed.success) return { error: errors.invalidMove };
    const { kind, id, parentId, index } = parsed.data;
    try {
      if (parentId && !(await folders.findById(parentId))) return { error: errors.folderNotFound };
      const move = kind === "folder" ? moveFolder : moveLeaf;
      const refused = await move(id, parentId, index);
      return refused ? { error: refused } : { message: "Item movido", payload: null };
    } catch (error) {
      return failed("moveItem", error);
    }
  };

  return { createFolder, renameFolder, deleteFolder, moveItem };
}
