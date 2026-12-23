import type { IJournalSummary } from "@magista/shared";

import type { JournalDialog } from "@/modules/journal/journal.types";
import type { ITreeLeafSlots } from "@/shared/components/organisms";

export interface JournalTreeLeafProps {
  document: IJournalSummary;
  slots: ITreeLeafSlots;
  isGm: boolean;
  selected: boolean;
  onOpen: (documentId: string) => void;
  onDialog: (dialog: JournalDialog) => void;
}
