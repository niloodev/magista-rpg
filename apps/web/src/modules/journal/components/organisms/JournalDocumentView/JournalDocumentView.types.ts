import type { IJournalDocument } from "@magista/shared";

export interface JournalDocumentViewProps {
  document: IJournalDocument;
  /** Draws the title as an `h2` above the image (the reading pane; windows show it in their title bar). */
  withTitle?: boolean;
}
