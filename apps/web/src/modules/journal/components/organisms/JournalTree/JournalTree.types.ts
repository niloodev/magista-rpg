import type { JournalOpenHandler } from "@/modules/journal/journal.types";

export interface JournalTreeProps {
  /** Opens a document (a floating window in the Arena, the reading pane in the Jornal page). */
  onOpen: JournalOpenHandler;
  /** Document shown in the reading pane, highlighted in the tree. */
  selectedId?: string | null;
}
