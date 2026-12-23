import { isErrorResult } from "@magista/shared";

import { fetchLibrary } from "@/modules/library/services/fetchLibrary";
import { currentAccountId, type AppStoreApi } from "@/modules/shell/store";

const latestRequest = new WeakMap<AppStoreApi, number>();

/**
 * Loads the character library of whoever is signed in into the store. Only the newest request counts, whoever asked
 * for it, and an answer is ignored when the account changed meanwhile.
 */
export async function loadLibrary(store: AppStoreApi): Promise<void> {
  const { session, startLibraryLoad } = store.getState();
  const role = session.data?.account.role;
  if (!role) return;
  const request = (latestRequest.get(store) ?? 0) + 1;
  latestRequest.set(store, request);
  startLibraryLoad();
  const accountId = currentAccountId(store.getState());
  const result = await fetchLibrary(role === "GM");
  if (request !== latestRequest.get(store) || accountId !== currentAccountId(store.getState()))
    return;
  if (isErrorResult(result)) store.getState().failLibraryLoad(result.error);
  else store.getState().finishLibraryLoad(result.payload);
}
