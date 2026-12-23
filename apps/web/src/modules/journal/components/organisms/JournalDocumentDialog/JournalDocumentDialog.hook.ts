"use client";

import {
  isErrorResult,
  JOURNAL_NAME_MAX_LENGTH,
  type IJournalDocument,
  type ILibraryImage,
} from "@magista/shared";
import { useEffect, useId, useState, type FormEvent } from "react";

import { useBusyFields } from "@/modules/images/hooks";
import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import {
  clearJournalImage,
  createJournalDocument,
  fetchJournalDocument,
  setJournalImage,
  updateJournalDocument,
} from "@/modules/journal/services";
import type { LoadStatus } from "@/shared/types";

import type { JournalDocumentDialogProps } from "./JournalDocumentDialog.types";

/**
 * Draft of a document (title, image from the library, text and GM notes). Editing loads the saved document
 * first; saving writes the text and then links or removes the image.
 */
export function useJournalDocumentDialog({ mode, onClose }: JournalDocumentDialogProps) {
  const formId = useId();
  const editId = mode.type === "edit" ? mode.documentId : null;
  const { busy, busyHandler } = useBusyFields();
  const [documentId, setDocumentId] = useState(mode.type === "edit" ? mode.documentId : null);
  const [saved, setSaved] = useState<IJournalDocument | null>(null);
  const [status, setStatus] = useState<LoadStatus>(mode.type === "edit" ? "loading" : "ready");
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [gmNotes, setGmNotes] = useState("");
  const [picked, setPicked] = useState<ILibraryImage | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!editId) return;
    let active = true;
    void fetchJournalDocument(editId).then((result) => {
      if (!active) return;
      if (isErrorResult(result)) {
        setStatus("error");
        setError(result.error);
        return;
      }
      setSaved(result.payload);
      setName(result.payload.name);
      setBody(result.payload.body);
      setGmNotes(result.payload.gmNotes ?? "");
      setStatus("ready");
    });
    return () => {
      active = false;
    };
  }, [editId]);

  const onPick = (image: ILibraryImage | null) => {
    setPicked(image);
    setRemoveImage(false);
    setError(null);
    if (image && !name.trim()) setName(image.name.slice(0, JOURNAL_NAME_MAX_LENGTH));
  };

  const saveText = async (trimmed: string) => {
    if (documentId) return updateJournalDocument(documentId, { name: trimmed, body, gmNotes });
    return createJournalDocument({
      name: trimmed,
      folderId: mode.type === "create" ? mode.folderId : null,
      body,
      gmNotes,
    });
  };

  const saveImage = async (id: string) => {
    if (picked) return setJournalImage(id, picked.id);
    if (removeImage && saved?.image) return clearJournalImage(id);
    return null;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || busy || status !== "ready") return;
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError(JOURNAL_TEXTS.nameRequired);
      return;
    }
    setPending(true);
    const text = await saveText(trimmed);
    if (isErrorResult(text)) {
      setPending(false);
      setError(text.error);
      return;
    }
    setDocumentId(text.payload.id);
    setSaved(text.payload);
    const image = await saveImage(text.payload.id);
    setPending(false);
    if (image && isErrorResult(image)) {
      setError(image.error);
      return;
    }
    onClose();
  };

  return {
    formId,
    editing: mode.type === "edit",
    status,
    name,
    body,
    gmNotes,
    picked,
    dirty: picked !== null || removeImage,
    currentImagePath: saved?.image?.thumbUrl ?? saved?.image?.url ?? null,
    removeImage,
    nameError,
    error,
    pending: pending || busy,
    busyHandler,
    onNameChange: (value: string) => {
      setName(value);
      setNameError(null);
    },
    onBodyChange: setBody,
    onGmNotesChange: setGmNotes,
    onPick,
    onRemoveCurrent: () => {
      setPicked(null);
      setRemoveImage(true);
    },
    onUndoRemove: () => setRemoveImage(false),
    submit,
  };
}
