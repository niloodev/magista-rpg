import { isErrorResult, type ICharacter } from "@magista/shared";

import {
  SAVE_CONFLICT_ERROR,
  SAVE_RECONCILE_ATTEMPTS,
  SHEET_LOST_STATUSES,
} from "./flushSheet.constants";
import type { SaveAttemptOutcome, SheetSaveDeps } from "./flushSheet.types";

/**
 * A newer version from someone else can arrive before the answer of this save. The draft kept only its GM-only
 * fields at that moment, so the sheet is loaded again to show the rest.
 */
async function catchUp(deps: SheetSaveDeps, saved: ICharacter): Promise<void> {
  const current = deps.read().character;
  if (!current || current.updatedAt <= saved.updatedAt) return;
  const latest = await deps.fetchLatest(saved.id);
  if (!isErrorResult(latest)) deps.applyRemote(latest.payload);
}

async function saveAttempt(deps: SheetSaveDeps): Promise<SaveAttemptOutcome> {
  const { character, revision, savedRevision } = deps.read();
  if (!character || revision === savedRevision) return "saved";
  deps.markSaving();
  const result = await deps.save(character.id, character.sheet, character.updatedAt);
  if (!isErrorResult(result)) {
    deps.markSaved(character.id, revision, result.payload.updatedAt);
    await catchUp(deps, result.payload);
    return "saved";
  }
  const latest = await deps.fetchLatest(character.id);
  if (isErrorResult(latest) && SHEET_LOST_STATUSES.includes(latest.status)) {
    deps.drop(character.id, latest.error);
    return "failed";
  }
  if (!isErrorResult(latest) && latest.payload.updatedAt !== character.updatedAt) {
    deps.applyRemote(latest.payload);
    return "conflict";
  }
  deps.markFailed(character.id, result.error);
  return "failed";
}

/**
 * Saves the pending sheet against its base version. When the server has a newer version, the remote
 * changes are reconciled into the draft and the save is retried a limited number of times; if it keeps
 * conflicting, the save is marked as failed so the user can retry instead of waiting forever.
 * Resolves to whether the server has the draft that was pending when it started.
 */
export async function saveWithReconcile(deps: SheetSaveDeps): Promise<boolean> {
  for (let attempt = 0; attempt <= SAVE_RECONCILE_ATTEMPTS; attempt += 1) {
    const outcome = await saveAttempt(deps);
    if (outcome !== "conflict") return outcome === "saved";
  }
  const { character } = deps.read();
  if (character) deps.markFailed(character.id, SAVE_CONFLICT_ERROR);
  return false;
}

const savesInFlight = new Map<string, Promise<unknown>>();

/**
 * Runs the save of a sheet after any save of the same sheet still running in this tab, even one started by
 * another instance of the page (a window docked or undocked keeps saving while the new one mounts).
 */
export async function saveExclusively<T>(characterId: string, task: () => Promise<T>): Promise<T> {
  let running = savesInFlight.get(characterId);
  while (running) {
    await running.catch(() => undefined);
    running = savesInFlight.get(characterId);
  }
  const current = task();
  savesInFlight.set(characterId, current);
  try {
    return await current;
  } finally {
    if (savesInFlight.get(characterId) === current) savesInFlight.delete(characterId);
  }
}
