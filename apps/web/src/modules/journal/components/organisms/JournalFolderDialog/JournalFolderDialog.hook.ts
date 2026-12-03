"use client";

import { useId, useState, type FormEvent } from "react";

import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";

import type { JournalFolderDialogProps } from "./JournalFolderDialog.types";

/**
 * Name of a journal folder being created or renamed.
 */
export function useJournalFolderDialog({
  initialName = "",
  onSubmit,
}: Pick<JournalFolderDialogProps, "initialName" | "onSubmit">) {
  const formId = useId();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError(JOURNAL_TEXTS.folderNameRequired);
      return;
    }
    setPending(true);
    const failure = await onSubmit(trimmed);
    setPending(false);
    if (failure) setError(failure);
  };

  return {
    formId,
    name,
    error,
    pending,
    onNameChange: (value: string) => {
      setName(value);
      setError(null);
    },
    submit,
  };
}
