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

/** Id of the logged account, to refuse answers that arrive after another one entered in the same tab. */
export function currentAccountId(state: AppStore): string | null {
  return state.session.data?.account.id ?? null;
}

/**
 * What the store keeps when the session changes. Nothing loaded for one account is left for the next one in the same
 * tab, and the journal load counter keeps growing so a late answer to the previous one is refused. Only sheet drafts
 * not saved yet survive an ended session, and only the account that wrote them gets them back.
 */
export function withSession(state: AppStore, data: ISession | null): Partial<AppStore> {
  const session: AppStore["session"] = { status: "ready", data };
  const accountId = data?.account.id ?? null;
  if (accountId === currentAccountId(state)) return { session };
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
    journal: {
      ...defaultJournalState.journal,
      library: {
        ...defaultJournalState.journal.library,
        loadSeq: state.journal.library.loadSeq + 1,
      },
    },
    sheets: Object.fromEntries(drafts),
    session,
  };
}
