"use client";

import { useEffect } from "react";

import {
  JOURNAL_HINT_KEY,
  JOURNAL_SKELETON_DEFAULT_ROWS,
} from "@/modules/journal/journal.constants";
import { journalTopRows, parseJournalRowsHint } from "@/modules/journal/journal.utils";
import { useApp } from "@/modules/shell/store";
import { useSkeletonHint, useSkeletonHintActions } from "@/modules/shell/providers";

/**
 * Rows the journal tree had on the last visit (for its skeleton), saved again whenever the tree loads.
 */
export function useJournalRowsHint(): number {
  const raw = useSkeletonHint(JOURNAL_HINT_KEY);
  const { setHint } = useSkeletonHintActions();
  const library = useApp((state) => state.journal.library);
  const rows = library.status === "ready" ? journalTopRows(library) : null;

  useEffect(() => {
    if (rows !== null && rows !== parseJournalRowsHint(raw)) setHint(JOURNAL_HINT_KEY, rows);
  }, [rows, raw, setHint]);

  return parseJournalRowsHint(raw) ?? JOURNAL_SKELETON_DEFAULT_ROWS;
}
