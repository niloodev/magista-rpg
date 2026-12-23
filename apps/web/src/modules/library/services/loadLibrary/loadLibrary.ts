import { isErrorResult } from "@magista/shared";

import { fetchLibrary } from "@/modules/library/services/fetchLibrary";
import { currentAccountId, type AppStoreApi } from "@/modules/shell/store";

/**
 * Loads the character library of whoever is signed in into the store. An answer is ignored when the account changed
 * meanwhile or `isStale` says a newer request took its place.
 */
export async function loadLibrary(
  store: AppStoreApi,
  isStale: () => boolean = () => false,
): Promise<void> {
  const { session, startLibraryLoad } = store.getState();
  const role = session.data?.account.role;
  if (!role) return;
  startLibraryLoad();
  const accountId = currentAccountId(store.getState());
  const result = await fetchLibrary(role === "GM");
  if (isStale() || accountId !== currentAccountId(store.getState())) return;
  if (isErrorResult(result)) store.getState().failLibraryLoad(result.error);
  else store.getState().finishLibraryLoad(result.payload);
}
