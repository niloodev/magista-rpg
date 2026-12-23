import { arenaIdSchema, canControlToken, type IArenaToken } from "@magista/shared";

import type { IUpdateArenaTokenRow } from "@/core/models/arenaToken";

import type { IViewer } from "../../../controllers.types";
import { arenaErrors } from "../../arena.errors";
import type { IArenaControllerDeps, IArenaTokenChange } from "../../arena.types";
import { statusDelivery, tokenAudience, touchesStatus } from "../../arena.utils";
import type { IArenaContext } from "./arenaContext.types";

/**
 * What every part of the Arena controller shares: the dependencies, the access checks, storing token patches with
 * their audiences and measuring old maps.
 */
export function createArenaContext(deps: IArenaControllerDeps): IArenaContext {
  const { scenes, tokens, characters, accounts, images } = deps;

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

  return {
    ...deps,
    failed,
    isId,
    cleanup,
    measureOldMaps,
    authorizeMany,
    validViewers,
    storePatches,
  };
}
