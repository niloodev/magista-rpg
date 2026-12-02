"use client";

import { useId, useMemo, useState, type FormEvent } from "react";

import { folderOptions } from "@/modules/images/images.utils";

import { ROOT_VALUE } from "./ImageMoveDialog.constants";
import type { ImageMoveDialogProps } from "./ImageMoveDialog.types";

/**
 * Destination folder of a move (starts at the folder of the first image) and the submit state.
 */
export function useImageMoveDialog({ images, folders, onSubmit }: ImageMoveDialogProps) {
  const formId = useId();
  const [value, setValue] = useState(images[0]?.folderId ?? ROOT_VALUE);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const options = useMemo(
    () =>
      folderOptions(folders).map((option) => ({
        value: option.id ?? ROOT_VALUE,
        label: option.label,
      })),
    [folders],
  );

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    const failure = await onSubmit(value === ROOT_VALUE ? null : value);
    setPending(false);
    setError(failure);
  };

  return {
    formId,
    value,
    options,
    error,
    pending,
    onChange: (next: string) => {
      setValue(next);
      setError(null);
    },
    submit,
  };
}
