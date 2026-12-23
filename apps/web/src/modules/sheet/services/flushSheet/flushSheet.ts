import { fetchCharacter } from "@/modules/sheet/services/fetchCharacter";
import { saveSheet } from "@/modules/sheet/services/saveSheet";
import { EMPTY_SHEET_ENTRY } from "@/modules/sheet/store";
import type { AppStoreApi } from "@/modules/shell/store";

import { saveExclusively, saveWithReconcile } from "./flushSheet.utils";

/**
 * Saves the pending edits of an open sheet now, one save at a time, and resolves to whether they reached the server.
 * A rejected save is reconciled once: if the server has a newer version, the GM-only fields are merged in and it
 * retries.
 */
export function flushSheet(store: AppStoreApi, characterId: string): Promise<boolean> {
  return saveExclusively(characterId, () =>
    saveWithReconcile({
      read: () => store.getState().sheets[characterId] ?? EMPTY_SHEET_ENTRY,
      save: saveSheet,
      fetchLatest: fetchCharacter,
      markSaving: () => store.getState().markSheetSaving(characterId),
      markSaved: (id, revision, updatedAt) =>
        store.getState().markSheetSaved(id, revision, updatedAt),
      markFailed: (id, error) => store.getState().markSheetSaveFailed(id, error),
      applyRemote: (latest) => store.getState().applyRemoteCharacter(latest),
    }),
  );
}
