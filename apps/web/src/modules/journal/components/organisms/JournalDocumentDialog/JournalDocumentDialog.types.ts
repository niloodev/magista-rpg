export type JournalDocumentDialogMode =
  { type: "create"; folderId: string | null } | { type: "edit"; documentId: string };

export interface JournalDocumentDialogProps {
  mode: JournalDocumentDialogMode;
  onClose: () => void;
}
