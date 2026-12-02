"use client";

import { ARENA_NAME_MAX_LENGTH, type ILibraryImage, type TokenStyle } from "@magista/shared";
import { useId, useState, type FormEvent } from "react";

import { ARENA_PLACEMENT_TEXTS } from "@/modules/arena/arena.constants";
import { useBusyFields } from "@/modules/images/hooks";
import { pickedPreview } from "@/modules/images/images.utils";

import type { NpcTokenDialogProps } from "./NpcTokenDialog.types";

/**
 * Draft, validation and submit state of the NPC token form: name required, image optional (from the library;
 * a file dropped on the field goes to the library first), and the token takes the image name when none was
 * typed.
 */
export function useNpcTokenDialog({ onSubmit }: Pick<NpcTokenDialogProps, "onSubmit">) {
  const formId = useId();
  const { busy, busyHandler } = useBusyFields();
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<ILibraryImage | null>(null);
  const [style, setStyle] = useState<TokenStyle>("portrait");
  const preview = pickedPreview(picked)?.url ?? null;
  const hasImage = Boolean(picked);
  const [nameError, setNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onNameChange = (value: string) => {
    setName(value);
    setNameError(null);
  };

  const onImageChange = (image: ILibraryImage | null) => {
    setPicked(image);
    if (image && !name.trim()) setName(image.name.slice(0, ARENA_NAME_MAX_LENGTH));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || busy) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError(ARENA_PLACEMENT_TEXTS.nameRequired);
      document.getElementById(`${formId}-name`)?.focus();
      return;
    }
    setFormError(null);
    setPending(true);
    const failure = await onSubmit(trimmed, picked, hasImage ? style : "portrait");
    setPending(false);
    if (failure) {
      setFormError(failure);
      document.getElementById(`${formId}-name`)?.focus();
    }
  };

  return {
    formId,
    name,
    picked,
    style: hasImage ? style : ("portrait" as const),
    preview,
    hasImage,
    onImageChange,
    onStyleChange: setStyle,
    nameError,
    formError,
    pending,
    onNameChange,
    busy,
    busyHandler,
    submit,
  };
}
