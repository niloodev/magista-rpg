import {
  JOURNAL_SKELETON_LABEL,
  JOURNAL_SKELETON_SAMPLE,
  JOURNAL_TEXTS,
  JOURNAL_TREE_LABELS,
} from "@/modules/journal/journal.constants";
import {
  ActionsSkeleton,
  HandleSkeleton,
  RootRowSkeleton,
} from "@/modules/library/components/molecules";
import { Skeleton } from "@/shared/components/atoms";
import { SkeletonRegion } from "@/shared/components/molecules";

import type { JournalTreeSkeletonProps } from "./JournalTreeSkeleton.types";

/**
 * Loading state of the journal tree: the real root line and rows in the `JournalRow` frame (handle and menu
 * only for the GM), all inert.
 */
export function JournalTreeSkeleton({ rows, gm, announce = true }: JournalTreeSkeletonProps) {
  return (
    <SkeletonRegion
      label={JOURNAL_SKELETON_LABEL}
      announce={announce}
      className="flex flex-col gap-3"
    >
      <RootRowSkeleton label={JOURNAL_TREE_LABELS.rootIdle} />
      <ul className="space-y-2">
        {Array.from({ length: rows }, (_, row) => (
          <li
            key={row}
            className="flex min-h-14 items-center gap-2.5 border border-white/10 bg-gradient-to-r from-void-700/70 to-black/50 p-1.5"
          >
            {gm && <HandleSkeleton />}
            <span className="flex h-10 w-10 shrink-0 border border-white/10 bg-void-800">
              <Skeleton shape="block" className="h-full w-full" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-serif text-[15px] tracking-wide">
                <Skeleton shape="glyphs">{JOURNAL_SKELETON_SAMPLE}</Skeleton>
              </span>
              {gm && (
                <span className="block font-sans text-xs">
                  <Skeleton shape="glyphs">{JOURNAL_TEXTS.onlyGm}</Skeleton>
                </span>
              )}
            </span>
            {gm && <ActionsSkeleton />}
          </li>
        ))}
      </ul>
    </SkeletonRegion>
  );
}
