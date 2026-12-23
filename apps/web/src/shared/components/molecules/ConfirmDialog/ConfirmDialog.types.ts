export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  /** Returning a promise keeps the button busy (and deaf to a second click) until it settles. */
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}
