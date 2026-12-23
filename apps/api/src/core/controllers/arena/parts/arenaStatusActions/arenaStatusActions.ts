import {
  applyArenaChangeInputSchema,
  applyResourceChange,
  canControlToken,
  resolveAutoEffect,
  hasResource,
  type IArenaToken,
} from "@magista/shared";

import { arenaErrors } from "../../arena.errors";
import type { IArenaController } from "../../arena.types";
import { statusDelivery, tokenAudience } from "../../arena.utils";
import type { IArenaContext } from "../arenaContext";

/**
 * Damage and healing on the tokens, and who gets the status of each sheet.
 */
export function createArenaStatusActions({
  scenes,
  tokens,
  resources,
  characters,
  failed,
}: IArenaContext): Pick<IArenaController, "applyChange" | "characterStatusDeliveries"> {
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

  return { applyChange, characterStatusDeliveries };
}
