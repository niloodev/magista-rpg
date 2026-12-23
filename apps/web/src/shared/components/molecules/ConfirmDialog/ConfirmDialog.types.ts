import type { IconName } from "@/shared/components/atoms";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  /** Icon of the confirm button; the trash is only for what deletes. */
  icon?: IconName;
  /** `primary` for a choice that loses nothing. */
  tone?: "destructive" | "primary";
  /** Returning a promise keeps the button busy (and deaf to a second click) until it settles. */
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}
