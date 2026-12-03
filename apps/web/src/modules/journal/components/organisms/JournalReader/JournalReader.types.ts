import type { IJournalDocument } from "@magista/shared";

export interface JournalReaderProps {
  documentId: string;
  /** A copy already at hand (a reveal), shown while the fresh one loads. */
  initial?: IJournalDocument | null;
  withTitle?: boolean;
}
