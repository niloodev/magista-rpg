import {
  ARENA_PLAYER_TOKENS_PER_SHEET,
  clampToMap,
  createArenaTokenInputSchema,
  copyArenaTokensInputSchema,
  deleteArenaTokensInputSchema,
  moveArenaTokensInputSchema,
  updateArenaTokenInputSchema,
  updateArenaTokensInputSchema,
} from "@magista/shared";

import { passTurnsOf } from "../../../controllers.utils";
import { arenaErrors } from "../../arena.errors";
import type { IArenaController } from "../../arena.types";
import { hasOwnImage, statusDelivery, tokenAudience, tokenRowPatch } from "../../arena.utils";
import type { IArenaContext } from "../arenaContext";

/**
 * Tokens of a scene: creating, editing, copying, moving and removing. A player only reaches the tokens of the sheets granted to them.
 */
export function createArenaTokenActions({
  scenes,
  tokens,
  turns,
  characters,
  images,
  assets,
  failed,
  isId,
  cleanup,
  authorizeMany,
  validViewers,
  storePatches,
}: IArenaContext): Pick<
  IArenaController,
  | "createToken"
  | "updateToken"
  | "updateTokens"
  | "copyTokens"
  | "deleteTokens"
  | "deleteToken"
  | "move"
  | "characterTokenChanges"
> {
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
    createToken,
    updateToken,
    updateTokens,
    copyTokens,
    deleteTokens,
    deleteToken,
    move,
    characterTokenChanges,
  };
}
