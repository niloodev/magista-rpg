import { useCallback, useMemo } from "react";

import { toMediaUrl } from "@/core/services/http";
import { journalAudienceLabel, journalDocumentMenu } from "@/modules/journal/journal.utils";

import type { JournalTreeLeafProps } from "./JournalTreeLeaf.types";

/**
 * Row data of a document: thumbnail, open handler, who sees it and the GM menu.
 */
export function useJournalTreeLeaf({
  document,
  isGm,
  onOpen,
  onDialog,
}: Omit<JournalTreeLeafProps, "slots" | "selected">) {
  const open = useCallback(() => onOpen(document.id), [onOpen, document.id]);
  const menu = useMemo(
    () => (isGm ? journalDocumentMenu(document, { open: onOpen, dialog: onDialog }) : []),
    [isGm, document, onOpen, onDialog],
  );
  return {
    thumbUrl: toMediaUrl(document.thumbUrl),
    audience: isGm ? journalAudienceLabel(document) : null,
    shared: Boolean(document.sharedWithAll) || (document.accountIds?.length ?? 0) > 0,
    open,
    menu,
  };
}
