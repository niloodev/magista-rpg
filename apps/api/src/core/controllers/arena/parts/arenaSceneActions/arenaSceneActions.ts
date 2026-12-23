import {
  ARENA_MAP_MAX_BYTES,
  ARENA_MAP_MAX_PIXELS,
  ARENA_MAP_MAX_SIDE,
  arenaBoardInputSchema,
  createArenaSceneInputSchema,
  moveArenaLibraryItemInputSchema,
  renameArenaSceneInputSchema,
  setActiveSceneInputSchema,
  contextImageName,
  imageFitsUse,
  useImageInputSchema,
} from "@magista/shared";

import { createFolderActions } from "../../../folderActions";
import { arenaErrors } from "../../arena.errors";
import type { IArenaController } from "../../arena.types";
import { sceneAudience } from "../../arena.utils";
import type { IArenaContext } from "../arenaContext";

/**
 * The scene library of the GM: scenes, their maps and board, folders and which scene is live.
 */
export function createArenaSceneActions({
  scenes,
  folders,
  images,
  assets,
  failed,
  isId,
  cleanup,
  measureOldMaps,
}: IArenaContext): Pick<
  IArenaController,
  | "listLibrary"
  | "createScene"
  | "renameScene"
  | "deleteScene"
  | "setSceneMap"
  | "setSceneMapFromAsset"
  | "setSceneBoard"
  | "setActiveScene"
  | "moveLibraryItem"
  | "createFolder"
  | "renameFolder"
  | "deleteFolder"
> {
  const listLibrary: IArenaController["listLibrary"] = async (viewer) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    try {
      await measureOldMaps();
      const [sceneList, folderList] = await Promise.all([scenes.list(), folders.list()]);
      return { message: "Cenas carregadas", payload: { scenes: sceneList, folders: folderList } };
    } catch (error) {
      return failed("listLibrary", error);
    }
  };

  const createScene: IArenaController["createScene"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    const parsed = createArenaSceneInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidName };
    const { name, folderId } = parsed.data;
    try {
      if (folderId && !(await folders.findById(folderId)))
        return { error: arenaErrors.folderNotFound };
      return { message: "Cena criada", payload: await scenes.create(name, folderId) };
    } catch (error) {
      return failed("createScene", error);
    }
  };

  const renameScene: IArenaController["renameScene"] = async (viewer, id, input) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.sceneNotFound };
    const parsed = renameArenaSceneInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidName };
    try {
      const scene = await scenes.rename(id, parsed.data.name);
      if (!scene) return { error: arenaErrors.sceneNotFound };
      const audience = sceneAudience(id, await scenes.findActiveSceneId());
      return { message: "Cena renomeada", payload: { scene, audience } };
    } catch (error) {
      return failed("renameScene", error);
    }
  };

  const deleteScene: IArenaController["deleteScene"] = async (viewer, id) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.sceneNotFound };
    try {
      const audience = sceneAudience(id, await scenes.findActiveSceneId());
      const removed = await scenes.remove(id);
      if (!removed) return { error: arenaErrors.sceneNotFound };
      await cleanup(images.removeScene(id));
      for (const tokenId of removed.legacyTokenIds) await cleanup(images.removeToken(tokenId));
      for (const key of new Set(removed.imageKeys)) await cleanup(assets.release(key));
      return { message: "Cena excluída", payload: { sceneId: id, audience } };
    } catch (error) {
      return failed("deleteScene", error);
    }
  };

  const setSceneMap: IArenaController["setSceneMap"] = async (viewer, id, upload) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.sceneNotFound };
    if (!upload.file || upload.file.length === 0) return { error: arenaErrors.imageMissing };
    if (upload.file.length > ARENA_MAP_MAX_BYTES) return { error: arenaErrors.mapTooLarge };
    const size = images.sizeOf(upload.file);
    if (!size) return { error: arenaErrors.imageInvalid };
    if (
      size.width > ARENA_MAP_MAX_SIDE ||
      size.height > ARENA_MAP_MAX_SIDE ||
      size.width * size.height > ARENA_MAP_MAX_PIXELS
    )
      return { error: arenaErrors.mapTooBig };
    try {
      const scene = await scenes.findById(id);
      if (!scene) return { error: arenaErrors.sceneNotFound };
      await measureOldMaps();
      const stored = await assets.ingest(upload.file, {
        name: contextImageName(scene.name, "mapa"),
        folderId: null,
        linked: true,
      });
      if (!stored) return { error: arenaErrors.imageInvalid };
      return await linkSceneMap(id, stored.key, size);
    } catch (error) {
      return failed("setSceneMap", error);
    }
  };

  const linkSceneMap = async (
    id: string,
    key: string,
    size: { width: number; height: number },
  ): Promise<Awaited<ReturnType<IArenaController["setSceneMap"]>>> => {
    const change = await scenes.setMapKey(id, key, size);
    if (!change) return { error: arenaErrors.sceneNotFound };
    if (change.previousKey && change.previousKey !== key)
      await cleanup(assets.release(change.previousKey));
    const audience = sceneAudience(id, await scenes.findActiveSceneId());
    return { message: "Mapa salvo", payload: { scene: change.scene, audience } };
  };

  const setSceneMapFromAsset: IArenaController["setSceneMapFromAsset"] = async (
    viewer,
    id,
    input,
  ) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.sceneNotFound };
    const parsed = useImageInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.imageNotFound };
    try {
      if (!(await scenes.findById(id))) return { error: arenaErrors.sceneNotFound };
      await measureOldMaps();
      const asset = await assets.link(parsed.data.assetId);
      if (!asset) return { error: arenaErrors.imageNotFound };
      if (!imageFitsUse(asset, "map")) return { error: arenaErrors.mapTooBig };
      return await linkSceneMap(id, asset.key, { width: asset.width, height: asset.height });
    } catch (error) {
      return failed("setSceneMapFromAsset", error);
    }
  };

  const setSceneBoard: IArenaController["setSceneBoard"] = async (viewer, id, input) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.sceneNotFound };
    const parsed = arenaBoardInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidBoard };
    try {
      await measureOldMaps();
      const scene = await scenes.setBoard(id, parsed.data);
      if (!scene) return { error: arenaErrors.sceneNotFound };
      const audience = sceneAudience(id, await scenes.findActiveSceneId());
      return { message: "Tamanho do tabuleiro salvo", payload: { scene, audience } };
    } catch (error) {
      return failed("setSceneBoard", error);
    }
  };

  const setActiveScene: IArenaController["setActiveScene"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    const parsed = setActiveSceneInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidScene };
    const { sceneId } = parsed.data;
    try {
      if (sceneId && !(await scenes.findById(sceneId))) return { error: arenaErrors.sceneNotFound };
      await scenes.setActiveScene(sceneId);
      return { message: "Cena ativa atualizada", payload: { activeSceneId: sceneId } };
    } catch (error) {
      return failed("setActiveScene", error);
    }
  };

  const { moveItem: moveLibraryItem, ...folderActions } = createFolderActions({
    folders,
    errors: arenaErrors,
    moveSchema: moveArenaLibraryItemInputSchema,
    moveLeaf: async (id, parentId, index) => {
      if (!(await scenes.findById(id))) return arenaErrors.sceneNotFound;
      await folders.moveScene(id, parentId, index);
      return null;
    },
    failed,
  });

  return {
    ...folderActions,
    listLibrary,
    createScene,
    renameScene,
    deleteScene,
    setSceneMap,
    setSceneMapFromAsset,
    setSceneBoard,
    setActiveScene,
    moveLibraryItem,
  };
}
