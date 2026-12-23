import {
  canSeeTokenStatus,
  visibleTurnOrder,
  encodeFogMask,
  tokenForPlayers,
} from "@magista/shared";

import { arenaErrors } from "../../arena.errors";
import type { IArenaController } from "../../arena.types";
import type { IArenaContext } from "../arenaContext";

/**
 * What each account sees when it opens the Arena: the live scene, a preview of the GM or the world map, and the maps to keep in cache.
 */
export function createArenaViewActions({
  scenes,
  tokens,
  turns,
  characters,
  worlds,
  failed,
  isId,
  measureOldMaps,
}: IArenaContext): Pick<IArenaController, "getView" | "listMapUrls"> {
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

  return { getView, listMapUrls };
}
