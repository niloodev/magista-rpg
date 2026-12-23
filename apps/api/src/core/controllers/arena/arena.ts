import {
  ARENA_PLAYER_TOKENS_PER_SHEET,
  ARENA_MAP_MAX_BYTES,
  ARENA_MAP_MAX_PIXELS,
  ARENA_MAP_MAX_SIDE,
  ARENA_TOKEN_IMAGE_MAX_BYTES,
  ARENA_TOKEN_IMAGE_MAX_SIDE,
  applyArenaChangeInputSchema,
  applyResourceChange,
  arenaBoardInputSchema,
  arenaIdSchema,
  canControlToken,
  resolveAutoEffect,
  canSeeTokenStatus,
  hasResource,
  clampToMap,
  createArenaFolderInputSchema,
  createArenaSceneInputSchema,
  isSameOrDescendant,
  moveArenaLibraryItemInputSchema,
  renameArenaFolderInputSchema,
  createArenaTokenInputSchema,
  copyArenaTokensInputSchema,
  deleteArenaTokensInputSchema,
  moveArenaTokensInputSchema,
  renameArenaSceneInputSchema,
  setActiveSceneInputSchema,
  updateArenaTokenInputSchema,
  updateArenaTokensInputSchema,
  visibleTurnOrder,
  encodeFogMask,
  contextImageName,
  imageFitsUse,
  useImageInputSchema,
  tokenForPlayers,
} from "@magista/shared";

import { arenaResourceModels } from "@/core/models/arenaResource";
import { arenaSceneModels } from "@/core/models/arenaScene";
import { arenaSceneFolderModels } from "@/core/models/arenaSceneFolder";
import { arenaTokenModels } from "@/core/models/arenaToken";
import { arenaTurnModels } from "@/core/models/arenaTurn";
import { arenaWorldModels } from "@/core/models/arenaWorld";
import { characterModels } from "@/core/models/character";
import { accountModels } from "@/core/models/account";
import { imageAssets } from "@/core/controllers/mediaAsset";
import { arenaImages } from "@/core/services/media";
import type { IArenaToken } from "@magista/shared";
import type { IUpdateArenaTokenRow } from "@/core/models/arenaToken";

import type { IViewer } from "../controllers.types";
import { passTurnsOf } from "../controllers.utils";
import { arenaErrors } from "./arena.errors";
import type { IArenaController, IArenaControllerDeps, IArenaTokenChange } from "./arena.types";
import {
  hasOwnImage,
  sceneAudience,
  statusDelivery,
  tokenAudience,
  tokenRowPatch,
  touchesStatus,
} from "./arena.utils";

/**
 * Builds the Arena controller: scenes (maps), the live scene, tokens and their movement.
 * The GM manages everything; a player sees the live scene without hidden tokens and moves only the tokens of
 * characters granted to their account. Access is read again on every move, so a revoked grant stops at once.
 */
export function createArenaController({
  scenes,
  folders,
  tokens,
  turns,
  resources,
  characters,
  accounts,
  images,
  assets,
  worlds,
}: IArenaControllerDeps): IArenaController {
  const failed = (action: string, error: unknown) => {
    console.error(`${action} failed:`, error);
    return { error: arenaErrors.unexpected };
  };

  const isId = (value: unknown): value is string => arenaIdSchema.safeParse(value).success;

  const cleanup = (task: Promise<void>) =>
    task.catch((error: unknown) => {
      console.error("arena media cleanup failed:", error);
    });

  const measuredMaps = new Set<string>();
  let measuring: Promise<void> | null = null;
  let allMeasured = false;

  /**
   * Measures, once per server process, the maps of scenes stored before their natural size was recorded, so
   * their board resolves to the size they always had. Concurrent requests share one run, and a map that cannot
   * be measured is not tried again until the server restarts.
   */
  const measureOldMaps = () => {
    if (allMeasured) return Promise.resolve();
    measuring ??= (async () => {
      const pending = (await scenes.findUnmeasuredMaps()).filter(
        ({ mapKey }) => !measuredMaps.has(mapKey),
      );
      if (pending.length === 0) allMeasured = true;
      for (const { id, mapKey } of pending) {
        measuredMaps.add(mapKey);
        const size = await images.readMapSize(mapKey).catch((error: unknown) => {
          console.error("arena map measure failed:", error);
          return null;
        });
        if (size) await scenes.setMapSize(id, size);
      }
    })().finally(() => {
      measuring = null;
    });
    return measuring;
  };

  const authorizeMany = async (viewer: IViewer, ids: string[]) => {
    const found = await tokens.findManyByIds(ids);
    const activeSceneId = await scenes.findActiveSceneId();
    if (viewer.role === "GM") return { allowed: found, forbidden: false, activeSceneId };
    const accessible = await characters.listAccessibleIds(viewer.accountId);
    const visible = found.filter((token) => token.sceneId === activeSceneId && !token.hidden);
    const allowed = visible.filter((token) => canControlToken(viewer, token, accessible));
    return { allowed, forbidden: visible.length > allowed.length, activeSceneId };
  };

  const validViewers = async (patches: IUpdateArenaTokenRow[]) => {
    const ids = [...new Set(patches.flatMap((patch) => patch.statusViewerIds ?? []))];
    return ids.length === 0 || (await accounts.countPlayersByIds(ids)) === ids.length;
  };

  /**
   * Stores token patches and pairs each stored token with its audiences and, when the patch touched what the
   * status depends on, the status to deliver (with the permissions it had before, to hide it from who lost them).
   */
  const storePatches = async (
    patches: { id: string; patch: IUpdateArenaTokenRow }[],
    before: Map<string, IArenaToken>,
  ): Promise<IArenaTokenChange[]> => {
    const statusIds = patches.filter(({ patch }) => touchesStatus(patch)).map(({ id }) => id);
    const previous = await tokens.listStatuses({ ids: statusIds });
    const previousAccess = new Map(previous.map((row) => [row.id, row.access]));
    const updated = await tokens.updateMany(patches);
    const activeSceneId = await scenes.findActiveSceneId();
    const current = await tokens.listStatuses({
      ids: updated.map((token) => token.id).filter((id) => statusIds.includes(id)),
    });
    const deliveries = new Map(
      current.map((row) => [
        row.id,
        statusDelivery(row, activeSceneId, previousAccess.get(row.id)),
      ]),
    );
    return updated.map((token) => ({
      token,
      audience: tokenAudience(token, activeSceneId),
      previousAudience: tokenAudience(before.get(token.id) ?? token, activeSceneId),
      ...(deliveries.has(token.id) ? { status: deliveries.get(token.id) } : {}),
    }));
  };

  const getView: IArenaController["getView"] = async (viewer, requestedSceneId, requestedWorld) => {
    const isGm = viewer.role === "GM";
    const wantsScene = isGm && requestedSceneId !== undefined && requestedSceneId !== "";
    const requestedId = wantsScene && isId(requestedSceneId) ? requestedSceneId : null;
    if (wantsScene && !requestedId) return { error: arenaErrors.sceneNotFound };
    try {
      await measureOldMaps();
      const live = await scenes.findLiveState();
      const showWorld = isGm
        ? requestedWorld === "1" || (!wantsScene && live.worldMapLive)
        : live.worldMapLive;
      const accessible = isGm ? [] : await characters.listAccessibleIds(viewer.accountId);
      if (showWorld) {
        const stored = await worlds.findWorld();
        return {
          message: "Arena carregada",
          payload: {
            activeSceneId: isGm ? live.sceneId : null,
            scene: null,
            tokens: [],
            controllableCharacterIds: accessible,
            statuses: {},
            turnOrder: null,
            worldLive: live.worldMapLive,
            world: {
              party: stored.party,
              fog: encodeFogMask(stored.fog),
              fogVersion: stored.fogVersion,
            },
            ...(isGm ? { statusAccess: {} } : {}),
          },
        };
      }
      const activeSceneId = live.worldMapLive ? null : live.sceneId;
      const targetId = requestedId ?? activeSceneId;
      const scene = targetId ? await scenes.findById(targetId) : null;
      if (requestedId && !scene) return { error: arenaErrors.sceneNotFound };
      const list = scene ? await tokens.listByScene(scene.id, { includeHidden: isGm }) : [];
      const controllableCharacterIds = accessible;
      const shownScene = scene && !isGm ? { ...scene, folderId: null } : scene;
      const statusRows = scene
        ? await tokens.listStatuses({ sceneId: scene.id, includeHidden: isGm })
        : [];
      const statuses = Object.fromEntries(
        statusRows
          .filter((row) =>
            canSeeTokenStatus(viewer, row, {
              accessibleCharacterIds: accessible,
              access: row.access,
            }),
          )
          .map((row) => [row.id, row.status]),
      );
      const order = scene ? await turns.findOrder(scene.id) : null;
      const turnOrder = order
        ? visibleTurnOrder(order, new Set(list.map((item) => item.id)))
        : null;
      return {
        message: "Arena carregada",
        payload: {
          activeSceneId: isGm ? live.sceneId : activeSceneId,
          scene: shownScene,
          tokens: isGm ? list : list.map(tokenForPlayers),
          controllableCharacterIds,
          statuses,
          turnOrder,
          worldLive: live.worldMapLive,
          world: null,
          ...(isGm
            ? { statusAccess: Object.fromEntries(statusRows.map((row) => [row.id, row.access])) }
            : {}),
        },
      };
    } catch (error) {
      return failed("getView", error);
    }
  };

  const listScenes: IArenaController["listScenes"] = async (viewer) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    try {
      return { message: "Cenas carregadas", payload: await scenes.list() };
    } catch (error) {
      return failed("listScenes", error);
    }
  };

  const listMapUrls: IArenaController["listMapUrls"] = async () => {
    try {
      const [all, live] = await Promise.all([scenes.list(), scenes.findLiveState()]);
      const active = all.find((scene) => scene.id === live.sceneId);
      const siblings = active ? all.filter((scene) => scene.folderId === active.folderId) : [];
      const urls = [...(active ? [active] : []), ...siblings, ...all].flatMap(
        (scene) => scene.mapUrl ?? [],
      );
      return { message: "Mapas carregados", payload: [...new Set(urls)] };
    } catch (error) {
      return failed("listMapUrls", error);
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

  const createFolder: IArenaController["createFolder"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    const parsed = createArenaFolderInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidName };
    const { name, parentId } = parsed.data;
    try {
      if (parentId && !(await folders.findById(parentId)))
        return { error: arenaErrors.folderNotFound };
      return { message: "Pasta criada", payload: await folders.create(name, parentId) };
    } catch (error) {
      return failed("createFolder", error);
    }
  };

  const renameFolder: IArenaController["renameFolder"] = async (viewer, id, input) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.folderNotFound };
    const parsed = renameArenaFolderInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidName };
    try {
      const folder = await folders.rename(id, parsed.data.name);
      return folder
        ? { message: "Pasta renomeada", payload: folder }
        : { error: arenaErrors.folderNotFound };
    } catch (error) {
      return failed("renameFolder", error);
    }
  };

  const deleteFolder: IArenaController["deleteFolder"] = async (viewer, id) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.folderNotFound };
    try {
      return (await folders.remove(id))
        ? { message: "Pasta excluída", payload: { id } }
        : { error: arenaErrors.folderNotFound };
    } catch (error) {
      return failed("deleteFolder", error);
    }
  };

  const moveLibraryItem: IArenaController["moveLibraryItem"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    const parsed = moveArenaLibraryItemInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidMove };
    const { kind, id, parentId, index } = parsed.data;
    try {
      const folderList = await folders.list();
      if (parentId && !folderList.some((folder) => folder.id === parentId))
        return { error: arenaErrors.folderNotFound };
      if (kind === "folder") {
        if (!folderList.some((folder) => folder.id === id))
          return { error: arenaErrors.folderNotFound };
        if (parentId && isSameOrDescendant(folderList, parentId, id))
          return { error: arenaErrors.invalidFolderMove };
        if (!(await folders.moveFolder(id, parentId, index)))
          return { error: arenaErrors.invalidFolderMove };
      } else {
        if (!(await scenes.findById(id))) return { error: arenaErrors.sceneNotFound };
        await folders.moveScene(id, parentId, index);
      }
      return { message: "Item movido", payload: null };
    } catch (error) {
      return failed("moveLibraryItem", error);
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

  const createToken: IArenaController["createToken"] = async (viewer, sceneId, input) => {
    if (!isId(sceneId)) return { error: arenaErrors.sceneNotFound };
    const parsed = createArenaTokenInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidToken };
    const gm = viewer.role === "GM";
    const { characterId, name, style, ...placement } = parsed.data;
    if (!gm && !characterId) return { error: arenaErrors.gmOnly };
    try {
      const liveSceneId = await scenes.findActiveSceneId();
      if (!gm && sceneId !== liveSceneId) return { error: arenaErrors.sceneNotFound };
      const scene = await scenes.findById(sceneId);
      if (!scene) return { error: arenaErrors.sceneNotFound };
      if (!gm) {
        const accessible = await characters.listAccessibleIds(viewer.accountId);
        if (!characterId || !accessible.includes(characterId))
          return { error: arenaErrors.ownSheetsOnly };
      } else if (characterId && !(await characters.exists(characterId)))
        return { error: arenaErrors.characterNotFound };
      if (!gm) placement.hidden = false;
      const token = await tokens.create(
        sceneId,
        {
          characterId,
          name: characterId ? null : (name ?? null),
          tokenStyle: characterId ? "portrait" : style,
          ...placement,
          ...clampToMap(placement, scene),
        },
        gm ? undefined : ARENA_PLAYER_TOKENS_PER_SHEET,
      );
      if (!token) return { error: arenaErrors.tooManyTokens };
      const activeSceneId = liveSceneId;
      const audience = tokenAudience(token, activeSceneId);
      const [row] = await tokens.listStatuses({ ids: [token.id] });
      return {
        message: "Token criado",
        payload: {
          token,
          audience,
          previousAudience: audience,
          ...(row ? { status: statusDelivery(row, activeSceneId) } : {}),
        },
      };
    } catch (error) {
      return failed("createToken", error);
    }
  };

  const updateToken: IArenaController["updateToken"] = async (viewer, id, input) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.tokenNotFound };
    const parsed = updateArenaTokenInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidToken };
    try {
      const existing = await tokens.findById(id);
      if (!existing) return { error: arenaErrors.tokenNotFound };
      const patch = tokenRowPatch(existing, parsed.data);
      if (Object.keys(patch).length === 0)
        return {
          error: parsed.data.status ? arenaErrors.characterStatus : arenaErrors.characterName,
        };
      if (!(await validViewers([patch]))) return { error: arenaErrors.invalidViewers };
      const [change] = await storePatches([{ id, patch }], new Map([[id, existing]]));
      if (!change) return { error: arenaErrors.tokenNotFound };
      return { message: "Token atualizado", payload: change };
    } catch (error) {
      return failed("updateToken", error);
    }
  };

  const updateTokens: IArenaController["updateTokens"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    const parsed = updateArenaTokensInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidToken };
    try {
      const existing = await tokens.findManyByIds(parsed.data.updates.map((update) => update.id));
      const byId = new Map(existing.map((token) => [token.id, token]));
      const patches = parsed.data.updates.flatMap(({ id, ...input }) => {
        const token = byId.get(id);
        if (!token) return [];
        const patch = tokenRowPatch(token, input);
        return Object.keys(patch).length > 0 ? [{ id, patch }] : [];
      });
      if (patches.length === 0) {
        if (existing.length === 0) return { error: arenaErrors.tokenNotFound };
        const wantedStatus = parsed.data.updates.some((update) => update.status !== undefined);
        return { error: wantedStatus ? arenaErrors.characterStatus : arenaErrors.characterName };
      }
      if (!(await validViewers(patches.map(({ patch }) => patch))))
        return { error: arenaErrors.invalidViewers };
      const changes = await storePatches(patches, byId);
      return { message: "Tokens atualizados", payload: changes };
    } catch (error) {
      return failed("updateTokens", error);
    }
  };

  const copyTokens: IArenaController["copyTokens"] = async (viewer, sceneId, input) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(sceneId)) return { error: arenaErrors.sceneNotFound };
    const parsed = copyArenaTokensInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidToken };
    try {
      const scene = await scenes.findById(sceneId);
      if (!scene) return { error: arenaErrors.sceneNotFound };
      const copies = parsed.data.tokens.map(({ sourceId, ...point }) => ({
        sourceId,
        ...clampToMap(point, scene),
      }));
      const created = await tokens.copyMany(sceneId, copies);
      if (created.length === 0) return { error: arenaErrors.tokenNotFound };
      const activeSceneId = await scenes.findActiveSceneId();
      const rows = await tokens.listStatuses({ ids: created.map((token) => token.id) });
      const deliveries = new Map(rows.map((row) => [row.id, statusDelivery(row, activeSceneId)]));
      const changes = created.map((token) => {
        const audience = tokenAudience(token, activeSceneId);
        const status = deliveries.get(token.id);
        return { token, audience, previousAudience: audience, ...(status ? { status } : {}) };
      });
      return { message: "Tokens colados", payload: changes };
    } catch (error) {
      return failed("copyTokens", error);
    }
  };

  const deleteTokens: IArenaController["deleteTokens"] = async (viewer, input) => {
    const parsed = deleteArenaTokensInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidToken };
    try {
      if (viewer.role !== "GM") {
        const auth = await authorizeMany(viewer, parsed.data.ids);
        if (auth.forbidden) return { error: arenaErrors.forbidden };
        if (auth.allowed.length !== parsed.data.ids.length)
          return { error: arenaErrors.tokenNotFound };
      }
      await passTurnsOf(turns, await tokens.findManyByIds(parsed.data.ids));
      const removed = await tokens.removeMany(parsed.data.ids);
      if (removed.length === 0) return { error: arenaErrors.tokenNotFound };
      for (const { id, imageKey } of removed)
        if (hasOwnImage(imageKey)) await cleanup(images.removeToken(id));
      const imageKeys = new Set(removed.flatMap((token) => token.imageKey ?? []));
      for (const key of imageKeys) await cleanup(assets.release(key));
      const activeSceneId = await scenes.findActiveSceneId();
      const removals = removed.map((token) => ({
        event: { id: token.id, sceneId: token.sceneId },
        audience: tokenAudience(token, activeSceneId),
      }));
      return { message: "Tokens removidos", payload: removals };
    } catch (error) {
      return failed("deleteTokens", error);
    }
  };

  const deleteToken: IArenaController["deleteToken"] = async (viewer, id) => {
    if (!isId(id)) return { error: arenaErrors.tokenNotFound };
    try {
      if (viewer.role !== "GM") {
        const auth = await authorizeMany(viewer, [id]);
        if (auth.forbidden) return { error: arenaErrors.forbidden };
        if (auth.allowed.length === 0) return { error: arenaErrors.tokenNotFound };
      }
      await passTurnsOf(turns, await tokens.findManyByIds([id]));
      const removed = await tokens.remove(id);
      if (!removed) return { error: arenaErrors.tokenNotFound };
      if (hasOwnImage(removed.imageKey)) await cleanup(images.removeToken(id));
      await cleanup(assets.release(removed.imageKey));
      const audience = tokenAudience(removed, await scenes.findActiveSceneId());
      return {
        message: "Token removido",
        payload: { event: { id, sceneId: removed.sceneId }, audience },
      };
    } catch (error) {
      return failed("deleteToken", error);
    }
  };

  const setTokenImage: IArenaController["setTokenImage"] = async (viewer, id, upload) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.tokenNotFound };
    if (!upload.file || upload.file.length === 0) return { error: arenaErrors.imageMissing };
    if (upload.file.length > ARENA_TOKEN_IMAGE_MAX_BYTES)
      return { error: arenaErrors.imageTooLarge };
    const size = images.sizeOf(upload.file);
    if (!size) return { error: arenaErrors.imageInvalid };
    if (size.width > ARENA_TOKEN_IMAGE_MAX_SIDE || size.height > ARENA_TOKEN_IMAGE_MAX_SIDE)
      return { error: arenaErrors.tokenImageTooBig };
    try {
      const existing = await tokens.findById(id);
      if (!existing) return { error: arenaErrors.tokenNotFound };
      if (existing.characterId) return { error: arenaErrors.npcOnly };
      const stored = await assets.ingest(upload.file, {
        name: contextImageName(existing.name ?? "Token", "token"),
        folderId: null,
        linked: true,
      });
      if (!stored) return { error: arenaErrors.imageInvalid };
      return await linkTokenImage(id, stored.key);
    } catch (error) {
      return failed("setTokenImage", error);
    }
  };

  const linkTokenImage = async (
    id: string,
    key: string,
  ): Promise<Awaited<ReturnType<IArenaController["setTokenImage"]>>> => {
    const change = await tokens.setImageKey(id, key);
    if (!change) return { error: arenaErrors.tokenNotFound };
    if (change.previousKey && change.previousKey !== key)
      await cleanup(assets.release(change.previousKey));
    const audience = tokenAudience(change.token, await scenes.findActiveSceneId());
    return {
      message: "Imagem salva",
      payload: { token: change.token, audience, previousAudience: audience },
    };
  };

  const setTokenImageFromAsset: IArenaController["setTokenImageFromAsset"] = async (
    viewer,
    id,
    input,
  ) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.tokenNotFound };
    const parsed = useImageInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.imageNotFound };
    try {
      const existing = await tokens.findById(id);
      if (!existing) return { error: arenaErrors.tokenNotFound };
      if (existing.characterId) return { error: arenaErrors.npcOnly };
      const asset = await assets.link(parsed.data.assetId);
      if (!asset) return { error: arenaErrors.imageNotFound };
      if (!imageFitsUse(asset, "token")) return { error: arenaErrors.tokenImageTooBig };
      return await linkTokenImage(id, asset.key);
    } catch (error) {
      return failed("setTokenImageFromAsset", error);
    }
  };

  const removeTokenImage: IArenaController["removeTokenImage"] = async (viewer, id) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.tokenNotFound };
    try {
      const existing = await tokens.findById(id);
      if (!existing) return { error: arenaErrors.tokenNotFound };
      if (existing.characterId) return { error: arenaErrors.npcOnly };
      const change = await tokens.setImageKey(id, null);
      if (!change) return { error: arenaErrors.tokenNotFound };
      await cleanup(assets.release(change.previousKey));
      const audience = tokenAudience(change.token, await scenes.findActiveSceneId());
      return {
        message: "Imagem removida",
        payload: { token: change.token, audience, previousAudience: audience },
      };
    } catch (error) {
      return failed("removeTokenImage", error);
    }
  };

  const move: IArenaController["move"] = async (viewer, input) => {
    const parsed = moveArenaTokensInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidMove };
    const { moves } = parsed.data;
    try {
      const auth = await authorizeMany(
        viewer,
        moves.map((entry) => entry.tokenId),
      );
      if (auth.allowed.length === 0)
        return { error: auth.forbidden ? arenaErrors.forbidden : arenaErrors.tokenNotFound };
      const allowedIds = new Set(auth.allowed.map((token) => token.id));
      const guard =
        viewer.role === "GM" || !auth.activeSceneId ? undefined : { sceneId: auth.activeSceneId };
      const sceneOf = new Map(auth.allowed.map((token) => [token.id, token.sceneId]));
      const boards = await scenes.findBoards([...new Set(sceneOf.values())]);
      const placed = moves.flatMap((entry) => {
        const board = boards.get(sceneOf.get(entry.tokenId) ?? "");
        if (!allowedIds.has(entry.tokenId) || !board) return [];
        return [{ ...entry, ...clampToMap(entry, board) }];
      });
      const moved = await tokens.moveMany(placed, guard);
      if (moved.length === 0) return { error: arenaErrors.tokenNotFound };
      const activeSceneId = await scenes.findActiveSceneId();
      const movedIds = new Set(moved.map((token) => token.id));
      const changes = moved.map((token) => {
        const audience = tokenAudience(token, activeSceneId);
        return { token, audience, previousAudience: audience };
      });
      const refused = moves.map((entry) => entry.tokenId).filter((id) => !movedIds.has(id));
      return { message: "Tokens movidos", payload: { changes, refused } };
    } catch (error) {
      return failed("move", error);
    }
  };

  const applyChange: IArenaController["applyChange"] = async (viewer, input) => {
    const parsed = applyArenaChangeInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.invalidChange };
    const { tokenIds, kind, resource, amount, attackerTokenId, effect } = parsed.data;
    try {
      const found = await tokens.findManyByIds(
        attackerTokenId ? [...tokenIds, attackerTokenId] : tokenIds,
      );
      const activeSceneId = await scenes.findActiveSceneId();
      const seen = (token: IArenaToken) =>
        viewer.role === "GM" || (token.sceneId === activeSceneId && !token.hidden);
      const visible = found.filter((token) => token.id !== attackerTokenId && seen(token));
      if (visible.length === 0) return { error: arenaErrors.tokenNotFound };
      const attacker = attackerTokenId
        ? found.find((token) => token.id === attackerTokenId)
        : undefined;
      if (attackerTokenId) {
        const accessible =
          viewer.role === "GM" ? [] : await characters.listAccessibleIds(viewer.accountId);
        const allowed =
          attacker !== undefined &&
          seen(attacker) &&
          visible.every((token) => token.sceneId === attacker.sceneId) &&
          canControlToken(viewer, attacker, accessible);
        if (!allowed) return { error: arenaErrors.invalidAttacker };
      }
      const attackerEffects =
        !effect && attacker?.characterId
          ? await characters.findSheetEffects(attacker.characterId)
          : null;
      const sheetStyle = attackerEffects
        ? resolveAutoEffect(kind, resource, attackerEffects)
        : undefined;
      const change = (value: Parameters<typeof applyResourceChange>[0]) =>
        hasResource(value) ? applyResourceChange(value, kind, amount) : null;
      const npcIds = visible.filter((token) => token.characterId === null).map((token) => token.id);
      const characterIds = [
        ...new Set(visible.flatMap((token) => (token.characterId ? [token.characterId] : []))),
      ];
      const changed = await resources.change({ npcIds, characterIds }, resource, change);
      const changedNpcIds = new Set(changed.npcIds);
      const changedCharacterIds = new Set(changed.sheets.map(({ character }) => character.id));
      const applied = visible.filter((token) =>
        token.characterId
          ? changedCharacterIds.has(token.characterId)
          : changedNpcIds.has(token.id),
      );
      if (applied.length === 0)
        return { error: resource === "health" ? arenaErrors.noHealth : arenaErrors.noSanity };
      const appliedIds = new Set(applied.map((token) => token.id));
      const statuses = await tokens
        .listStatuses({ ids: changed.npcIds })
        .then((rows) => rows.map((row) => statusDelivery(row, activeSceneId)))
        .catch((error: unknown) => {
          console.error("applyChange statuses failed:", error);
          return null;
        });
      return {
        message: "Mudança aplicada",
        payload: {
          result: {
            applied: tokenIds.filter((id) => appliedIds.has(id)),
            refused: tokenIds.filter((id) => !appliedIds.has(id)),
          },
          effects: applied.map((token) => {
            const audience = tokenAudience(token, activeSceneId);
            const showAttacker =
              attacker && (audience === "gm" || tokenAudience(attacker, activeSceneId) === "table");
            return {
              sceneId: token.sceneId,
              tokenId: token.id,
              kind,
              resource,
              amount,
              audience,
              ...(showAttacker ? { attackerTokenId: attacker.id } : {}),
              ...(effect ? { effect } : sheetStyle && showAttacker ? { effect: sheetStyle } : {}),
            };
          }),
          statuses,
          sheets: changed.sheets,
        },
      };
    } catch (error) {
      return failed("applyChange", error);
    }
  };

  const characterStatusDeliveries: IArenaController["characterStatusDeliveries"] = async (
    characterIds,
  ) => {
    try {
      if (characterIds.length === 0) return [];
      const activeSceneId = await scenes.findActiveSceneId();
      if (!activeSceneId) return [];
      const rows = await tokens.listStatuses({ characterIds, sceneId: activeSceneId });
      return characterIds.flatMap((characterId) => {
        const own = rows.filter((row) => row.characterId === characterId);
        const first = own[0];
        if (!first) return [];
        const isPublic = own.some((row) => row.access.public);
        const accountIds = [...new Set(own.flatMap((row) => row.access.accountIds))];
        if (!isPublic && accountIds.length === 0) return [];
        return [{ characterId, status: first.status, public: isPublic, accountIds }];
      });
    } catch (error) {
      console.error("characterStatusDeliveries failed:", error);
      return null;
    }
  };

  const characterTokenChanges: IArenaController["characterTokenChanges"] = async (characterId) => {
    try {
      const [found, activeSceneId] = await Promise.all([
        tokens.findManyByCharacter(characterId),
        scenes.findActiveSceneId(),
      ]);
      return found.map((token) => {
        const audience = tokenAudience(token, activeSceneId);
        return { token, audience, previousAudience: audience };
      });
    } catch (error) {
      console.error("characterTokenChanges failed:", error);
      return null;
    }
  };

  return {
    copyTokens,
    characterTokenChanges,
    removeTokenImage,
    applyChange,
    characterStatusDeliveries,
    getView,
    listScenes,
    listMapUrls,
    listLibrary,
    createFolder,
    renameFolder,
    deleteFolder,
    moveLibraryItem,
    createScene,
    renameScene,
    deleteScene,
    setSceneMap,
    setSceneMapFromAsset,
    setSceneBoard,
    setActiveScene,
    createToken,
    updateToken,
    deleteToken,
    setTokenImage,
    setTokenImageFromAsset,
    move,
    updateTokens,
    deleteTokens,
  };
}

export const arenaController = createArenaController({
  scenes: arenaSceneModels,
  folders: arenaSceneFolderModels,
  tokens: arenaTokenModels,
  turns: arenaTurnModels,
  resources: arenaResourceModels,
  characters: characterModels,
  accounts: accountModels,
  images: arenaImages,
  assets: imageAssets,
  worlds: arenaWorldModels,
});
