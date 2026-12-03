"use client";

import { useJournalDocument } from "@/modules/journal/hooks";
import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import { Button, Icon } from "@/shared/components/atoms";

import { JournalDocumentSkeleton } from "../../molecules";
import { JournalDocumentView } from "../JournalDocumentView";
import type { JournalReaderProps } from "./JournalReader.types";

/**
 * Loads a document and shows it: the skeleton while it loads, the document, and the error with "Tentar de novo"
 * (also when an open document stops being visible: deleted or access removed).
 */
export function JournalReader({
  documentId,
  initial = null,
  withTitle = false,
}: JournalReaderProps) {
  const { document, status, error, retry } = useJournalDocument(documentId, initial);
  if (status === "error")
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-3 border border-destructive/40 border-l-2 border-l-destructive bg-black/40 px-4 py-3 font-sans text-sm text-error"
      >
        <span className="flex items-center gap-2">
          <Icon name="circle-x" size={16} aria-hidden="true" />
          {error ?? JOURNAL_TEXTS.notFound}
        </span>
        <Button variant="secondary" size="sm" onClick={retry}>
          {JOURNAL_TEXTS.retry}
        </Button>
      </div>
    );
  if (!document) return <JournalDocumentSkeleton withTitle={withTitle} />;
  return <JournalDocumentView document={document} withTitle={withTitle} />;
}
