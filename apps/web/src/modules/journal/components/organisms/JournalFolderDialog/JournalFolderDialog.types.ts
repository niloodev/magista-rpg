export interface JournalFolderDialogProps {
  title: string;
  submitLabel: string;
  initialName?: string;
  /** Saves the name; returns the error to show, or null when done. */
  onSubmit: (name: string) => Promise<string | null>;
  onClose: () => void;
}
