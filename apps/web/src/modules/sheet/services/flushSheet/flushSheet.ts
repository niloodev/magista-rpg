import { fetchCharacter } from "@/modules/sheet/services/fetchCharacter";
import { saveSheet } from "@/modules/sheet/services/saveSheet";
import { EMPTY_SHEET_ENTRY, type SheetActions } from "@/modules/sheet/store";
import { currentAccountId, type AppStoreApi } from "@/modules/shell/store";

import { saveExclusively, saveWithReconcile } from "./flushSheet.utils";

/**
 * Saves the pending edits of an open sheet now, one save at a time, and resolves to whether they reached the server.
 * A rejected save is reconciled once: if the server has a newer version, the GM-only fields are merged in and it
 * retries. An answer that arrives after the account changed is ignored.
 */
export function flushSheet(store: AppStoreApi, characterId: string): Promise<boolean> {
  const accountId = currentAccountId(store.getState());
  const sameAccount = () => currentAccountId(store.getState()) === accountId;
  const act = (change: (actions: SheetActions) => void) => {
    if (sameAccount()) change(store.getState());
  };
  return saveExclusively(characterId, () =>
    saveWithReconcile({
      read: () => (sameAccount() && store.getState().sheets[characterId]) || EMPTY_SHEET_ENTRY,
      save: saveSheet,
      fetchLatest: fetchCharacter,
      markSaving: () => act((actions) => actions.markSheetSaving(characterId)),
      markSaved: (id, revision, updatedAt) =>
        act((actions) => actions.markSheetSaved(id, revision, updatedAt)),
      markFailed: (id, error) => act((actions) => actions.markSheetSaveFailed(id, error)),
      drop: (id, error) => act((actions) => actions.dropSheet(id, error)),
      applyRemote: (latest) => act((actions) => actions.applyRemoteCharacter(latest)),
    }),
  );
}
