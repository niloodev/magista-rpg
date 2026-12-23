"use client";

import type { MouseEvent } from "react";

import type { ArtDialogProps } from "./ArtDialog.types";

/**
 * Closes the native modal dialog (Esc and backdrop click do too).
 */
export function useArtDialog({ dialogRef }: ArtDialogProps) {
  const close = () => dialogRef.current?.close();
  const onBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) close();
  };
  return { close, onBackdropClick };
}
