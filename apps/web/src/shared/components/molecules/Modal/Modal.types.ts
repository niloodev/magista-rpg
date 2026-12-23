import type { ReactNode } from "react";

export type ModalSize = "sm" | "md" | "lg" | "xl";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: ModalSize;
  children: ReactNode;
  footer?: ReactNode;
  /**
   * The modal holds something the person writes: once a field changes, Esc, the X and a click outside ask before
   * throwing it away. The "Cancelar" of the footer is a clear choice and closes at once.
   */
  keepsDraft?: boolean;
  /** With `keepsDraft`: something changed that no field reports (an image picked from the library). */
  dirty?: boolean;
  /** Only what is inside the modal closes it (a password shown once, a request in flight). */
  locked?: boolean;
}
