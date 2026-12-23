"use client";

import { useJournalRowsHint } from "@/modules/journal/hooks";
import {
  JOURNAL_ACTIONS_ROW,
  JOURNAL_ACTION_BUTTON,
  JOURNAL_SKELETON_LABEL,
  JOURNAL_TEXTS,
} from "@/modules/journal/journal.constants";
import { Icon, Input } from "@/shared/components/atoms";
import { ButtonSkeleton, SkeletonRegion } from "@/shared/components/molecules";

import { JournalPageHeader, JournalTreeSkeleton } from "../../molecules";
import type { JournalPageSkeletonProps } from "./JournalPageSkeleton.types";

/**
 * Loading state of the Jornal page: the real header, the tree rows of the last visit and the empty reader.
 */
export function JournalPageSkeleton({ gm }: JournalPageSkeletonProps) {
  const rows = useJournalRowsHint();
  return (
    <main className="min-h-screen bg-void-900 px-4 py-10">
      <SkeletonRegion
        label={JOURNAL_SKELETON_LABEL}
        className="mx-auto flex w-full max-w-6xl flex-col gap-8"
      >
        <JournalPageHeader inert />
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <div className="flex flex-col gap-4" inert>
            {gm && (
              <div className={JOURNAL_ACTIONS_ROW}>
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
            <Input
              type="search"
              aria-label={JOURNAL_TEXTS.searchLabel}
              placeholder={JOURNAL_TEXTS.search}
              value=""
              readOnly
            />
            <JournalTreeSkeleton rows={rows} gm={gm} announce={false} />
          </div>
          <div className="border border-white/5 bg-black/40 p-5 max-lg:hidden">
            <p className="flex min-h-40 items-center justify-center gap-2 font-sans text-[15px] text-muted-strong">
              <Icon name="book-open-text" size={18} aria-hidden="true" />
              {JOURNAL_TEXTS.pickDocument}
            </p>
          </div>
        </div>
      </SkeletonRegion>
    </main>
  );
}
