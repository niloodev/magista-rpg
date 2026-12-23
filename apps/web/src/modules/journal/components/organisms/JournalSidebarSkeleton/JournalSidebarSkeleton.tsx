"use client";

import { useJournalRowsHint } from "@/modules/journal/hooks";
import {
  JOURNAL_ACTIONS_ROW,
  JOURNAL_ACTION_BUTTON,
  JOURNAL_TEXTS,
} from "@/modules/journal/journal.constants";
import { useApp } from "@/modules/shell/store";
import { Input } from "@/shared/components/atoms";
import { ButtonSkeleton } from "@/shared/components/molecules";

import { JournalTreeSkeleton } from "../../molecules";
import type { JournalSidebarSkeletonProps } from "./JournalSidebarSkeleton.types";

/**
 * Loading state of the journal tab: the GM buttons (inert copies) and the tree rows of the last visit.
 */
export function JournalSidebarSkeleton({ gm }: JournalSidebarSkeletonProps) {
  const rows = useJournalRowsHint();
  const sessionGm = useApp((state) => state.session.data?.account.role === "GM");
  const isGm = gm ?? sessionGm;
  return (
    <div className="flex flex-col gap-4">
      {isGm && (
        <div inert className={JOURNAL_ACTIONS_ROW}>
          <ButtonSkeleton
            label={JOURNAL_TEXTS.newDocument}
            variant="primary"
            size="sm"
            icon="file-plus"
            className={JOURNAL_ACTION_BUTTON}
          />
          <ButtonSkeleton
            label={JOURNAL_TEXTS.newFolder}
            size="sm"
            icon="folder-plus"
            className={JOURNAL_ACTION_BUTTON}
          />
        </div>
      )}
      <div inert>
        <Input
          type="search"
          aria-label={JOURNAL_TEXTS.searchLabel}
          placeholder={JOURNAL_TEXTS.search}
          value=""
          readOnly
        />
      </div>
      <JournalTreeSkeleton rows={rows} gm={isGm} announce={false} />
    </div>
  );
}
