import type { RefObject } from "react";

export interface ArtDialogProps {
  /** Whoever opens it calls `showModal()` on this. */
  dialogRef: RefObject<HTMLDialogElement | null>;
  src: string;
  name: string;
}
