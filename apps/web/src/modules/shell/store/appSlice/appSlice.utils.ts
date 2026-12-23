import type { ISession } from "@magista/shared";

import { defaultArenaState } from "@/modules/arena/store";
import { defaultImagesState } from "@/modules/images/store";
import { defaultJournalState } from "@/modules/journal/store";
import { defaultLibraryState } from "@/modules/library/store";
import { defaultMarkedState } from "@/modules/marked/store";
import { hasUnsavedWork } from "@/modules/sheet/store";
import { defaultShowcaseState } from "@/modules/showcase/store";
import { defaultTableState } from "@/modules/table/store";

import type { AppStore } from "./appSlice.types";

/**
 * What the store keeps when the session changes. Nothing loaded for one account is left for the next one in the same
 * tab. Only sheet drafts not saved yet survive an ended session, and only the account that wrote them gets them back.
 */
export function withSession(state: AppStore, data: ISession | null): Partial<AppStore> {
  const session: AppStore["session"] = { status: "ready", data };
  const accountId = data?.account.id ?? null;
  if (accountId === (state.session.data?.account.id ?? null)) return { session };
  const drafts = Object.entries(state.sheets).filter(
    ([, entry]) => hasUnsavedWork(entry) && (accountId === null || entry.accountId === accountId),
  );
  return {
    ...defaultTableState,
    ...defaultLibraryState,
    ...defaultMarkedState,
    ...defaultArenaState,
    ...defaultImagesState,
    ...defaultShowcaseState,
    ...defaultJournalState,
    sheets: Object.fromEntries(drafts),
    session,
  };
}
