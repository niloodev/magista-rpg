"use client";

import { useId, useState, type FormEvent } from "react";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";

import type { ImageNameDialogProps } from "./ImageNameDialog.types";

/**
 * Draft, validation and submit of the name form (folder or image); a refusal of the API lands on the field.
 */
export function useImageNameDialog({
  initialName = "",
  onSubmit,
}: Pick<ImageNameDialogProps, "initialName" | "onSubmit">) {
  const formId = useId();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onNameChange = (value: string) => {
    setName(value);
    setError(null);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError(IMAGE_TEXTS.nameRequired);
      return;
    }
    setPending(true);
    const failure = await onSubmit(trimmed);
    setPending(false);
    if (failure) setError(failure);
  };

  return { formId, name, error, pending, onNameChange, submit };
}
