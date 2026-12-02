"use client";

import { ARENA_NAME_MAX_LENGTH, type TokenStyle } from "@magista/shared";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";

import { toMediaUrl } from "@/core/services/http";
import { tokenNameFromFile } from "@/modules/arena/arena.utils";
import { useFilePreviews } from "@/shared/hooks";

import type { ArenaImageTokenDialogProps } from "./ArenaImageTokenDialog.types";
import { looksLikeFigure, urlLooksLikeFigure } from "./ArenaImageTokenDialog.utils";

/**
 * Names (from the file names) and style of the tokens made from dropped images. The style starts as the one
 * the first image suggests (transparent border: isometric) until the GM picks one.
 */
export function useArenaImageTokenDialog({ files, images, onSubmit }: ArenaImageTokenDialogProps) {
  const formId = useId();
  const [names, setNames] = useState(() => [
    ...files.map((file) => tokenNameFromFile(file.name)),
    ...images.map((image) => image.name.slice(0, ARENA_NAME_MAX_LENGTH)),
  ]);
  const [style, setStyle] = useState<TokenStyle>("portrait");
  const picked = useRef(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const filePreviews = useFilePreviews(files);
  const imagePreviews = useMemo(
    () => images.map((image) => toMediaUrl(image.thumbUrl ?? image.url)),
    [images],
  );
  const previews = useMemo(
    () => [...filePreviews, ...imagePreviews],
    [filePreviews, imagePreviews],
  );

  useEffect(() => {
    const [first] = files;
    const firstImage = imagePreviews[0];
    if (!first && !firstImage) return;
    let active = true;
    const probe = first ? looksLikeFigure(first) : urlLooksLikeFigure(firstImage ?? "");
    void probe.then((figure) => {
      if (active && !picked.current) setStyle(figure ? "figure" : "portrait");
    });
    return () => {
      active = false;
    };
  }, [files, imagePreviews]);

  const onStyleChange = (next: TokenStyle) => {
    picked.current = true;
    setStyle(next);
  };

  const onNameChange = (index: number, value: string) =>
    setNames((current) => current.map((name, at) => (at === index ? value : name)));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    setFormError(null);
    setPending(true);
    const failure = await onSubmit(names, style);
    setPending(false);
    if (failure) setFormError(failure);
  };

  return {
    formId,
    count: files.length + images.length,
    names,
    previews,
    style,
    formError,
    pending,
    onStyleChange,
    onNameChange,
    submit,
  };
}
