"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type PointerEvent,
  type SyntheticEvent,
} from "react";

import { AUTOFOCUS_SELECTOR, FIELD_SELECTOR } from "./Modal.constants";
import type { ModalProps } from "./Modal.types";
import { closeRequest } from "./Modal.utils";

/**
 * Syncs the native <dialog> with the open prop and focuses the first field (or [data-autofocus]). showModal() gives
 * focus trapping and Esc; focus goes back to what had it before opening, also when the modal is unmounted while
 * open (its content leaves the page before the dialog closes, so the browser alone would drop it on the body).
 * A click outside only counts when it also started there: selecting text and releasing outside keeps the modal.
 */
export function useModal({
  open,
  onClose,
  keepsDraft = false,
  dirty = false,
  locked = false,
}: Pick<ModalProps, "open" | "onClose" | "keepsDraft" | "dirty" | "locked">) {
  const [edited, setEdited] = useState(false);
  const [asking, setAsking] = useState(false);
  const pressedOutside = useRef(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    const target =
      dialog.querySelector<HTMLElement>(AUTOFOCUS_SELECTOR) ??
      dialog.querySelector<HTMLElement>(FIELD_SELECTOR);
    target?.focus();
    return () => {
      if (dialog.open) dialog.close();
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);

  const reset = () => {
    setEdited(false);
    setAsking(false);
  };
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    reset();
  }

  const requestClose = () => {
    const request = closeRequest({ locked, keepsDraft, edited: edited || dirty });
    if (request === "ask") setAsking(true);
    if (request === "close") onClose();
  };

  /** An Esc the browser will not let us refuse goes on to `onNativeClose`, which reopens before asking. */
  const onCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (event.target !== event.currentTarget || !event.cancelable) return;
    event.preventDefault();
    requestClose();
  };

  /** The browser closes a dialog by force on a second Esc in a row, without asking: bring it back and ask here. */
  const onNativeClose = (event: SyntheticEvent<HTMLDialogElement>) => {
    const dialog = event.currentTarget;
    if (event.target !== dialog || !open || dialog.open) return;
    dialog.showModal();
    requestClose();
  };

  const onInput = (event: FormEvent<HTMLDialogElement>) => {
    const field = event.target;
    if (field instanceof Element && field.closest("dialog") === event.currentTarget)
      setEdited(true);
  };

  const onPointerDown = (event: PointerEvent<HTMLDialogElement>) => {
    pressedOutside.current = event.target === event.currentTarget;
  };

  const onBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget && pressedOutside.current) requestClose();
  };

  return {
    dialogRef,
    titleId,
    descriptionId,
    asking,
    requestClose,
    onKeepEditing: () => setAsking(false),
    onDiscard: () => {
      reset();
      onClose();
    },
    onCancel,
    onNativeClose,
    onInput,
    onPointerDown,
    onBackdropClick,
  };
}
