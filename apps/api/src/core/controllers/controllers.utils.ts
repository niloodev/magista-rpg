import { removeTurnEntries, type IArenaToken } from "@magista/shared";

import type { IArenaTurnModels } from "@/core/models/arenaTurn";
import type { ICharacterModels } from "@/core/models/character";

import type { IViewer } from "./controllers.types";

/**
 * The GM can access every character; a player only the ones the GM granted to their account.
 */
export async function canAccessCharacter(
  viewer: IViewer,
  characterId: string,
  characters: Pick<ICharacterModels, "hasAccess">,
): Promise<boolean> {
  return viewer.role === "GM" || characters.hasAccess(characterId, viewer.accountId);
}

/**
 * Passes the turn on before tokens are removed, when one of them holds it (their entries go with them).
 */
export async function passTurnsOf(
  turns: Pick<IArenaTurnModels, "findOrder" | "change">,
  removing: Pick<IArenaToken, "id" | "sceneId">[],
): Promise<void> {
  for (const sceneId of new Set(removing.map((token) => token.sceneId))) {
    const ids = removing.filter((token) => token.sceneId === sceneId).map((token) => token.id);
    const current = (await turns.findOrder(sceneId))?.currentTokenId ?? null;
    if (current === null || !ids.includes(current)) continue;
    await turns.change(sceneId, (order) =>
      order.currentTokenId !== null && ids.includes(order.currentTokenId)
        ? { ...order, ...removeTurnEntries(order, ids) }
        : null,
    );
  }
}

/**
 * Runs a task without holding the response; a failure is only logged.
 */
export function runInBackground(label: string, task: () => Promise<void>): void {
  void task().catch((error: unknown) => console.error(`${label} failed:`, error));
}
