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
 * Runs a task without holding the response; a failure is only logged.
 */
export function runInBackground(label: string, task: () => Promise<void>): void {
  void task().catch((error: unknown) => console.error(`${label} failed:`, error));
}
