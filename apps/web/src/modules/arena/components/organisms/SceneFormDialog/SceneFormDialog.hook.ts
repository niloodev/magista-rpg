"use client";

import { ARENA_NAME_MAX_LENGTH, type ILibraryImage } from "@magista/shared";
import { useId, useState, type FormEvent } from "react";

import { SCENE_TEXTS } from "@/modules/arena/arena.constants";
import { useBusyFields } from "@/modules/images/hooks";

import type { SceneFormDialogProps } from "./SceneFormDialog.types";

/**
 * Draft, validation and submit state of the scene, folder and map forms. The map is an image of the library
 * (a file dropped on the field goes to the library first); a new scene takes its name when none was typed.
 */
export function useSceneFormDialog({
  nameLabel,
  initialName = "",
  mapRequired = false,
  onSubmit,
}: Pick<SceneFormDialogProps, "nameLabel" | "initialName" | "mapRequired" | "onSubmit">) {
  const formId = useId();
  const { busy, busyHandler } = useBusyFields();
  const [name, setName] = useState(initialName);
  const [picked, setPicked] = useState<ILibraryImage | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onNameChange = (value: string) => {
    setName(value);
    setNameError(null);
  };

  const onMapChange = (image: ILibraryImage | null) => {
    setPicked(image);
    setMapError(null);
    if (image && nameLabel !== null && !name.trim())
      setName(image.name.slice(0, ARENA_NAME_MAX_LENGTH));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || busy) return;
    const trimmed = name.trim();
    if (nameLabel !== null && !trimmed) {
      setNameError(SCENE_TEXTS.nameRequired);
      return;
    }
    if (mapRequired && !picked) {
      setMapError(SCENE_TEXTS.mapRequired);
      return;
    }
    setPending(true);
    const failure = await onSubmit({ name: trimmed, picked });
    setPending(false);
    if (!failure) return;
    if (nameLabel !== null) setNameError(failure);
    else setMapError(failure);
  };

  return {
    formId,
    name,
    picked,
    nameError,
    mapError,
    pending,
    onNameChange,
    onMapChange,
    busy,
    busyHandler,
    submit,
  };
}
