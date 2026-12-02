export interface ImageNameDialogProps {
  title: string;
  label: string;
  submitLabel: string;
  initialName?: string;
  maxLength: number;
  onSubmit: (name: string) => Promise<string | null>;
  onClose: () => void;
}
