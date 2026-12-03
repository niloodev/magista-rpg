import type { IJournalSummary } from "@magista/shared";

/** "access" edits who sees the document; "reveal" opens it for the chosen players (and grants access). */
export type JournalAudienceMode = "access" | "reveal";

export interface JournalAudienceDialogProps {
  mode: JournalAudienceMode;
  document: IJournalSummary;
  onClose: () => void;
  /** After a reveal went out (to tell the GM it worked). */
  onRevealed?: () => void;
}
