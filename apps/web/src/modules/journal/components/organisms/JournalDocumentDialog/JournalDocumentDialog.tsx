"use client";

import { JOURNAL_NAME_MAX_LENGTH, JOURNAL_TEXT_MAX_LENGTH } from "@magista/shared";

import { LibraryImageField } from "@/modules/images/components/organisms/LibraryImageField";
import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import { Button, Icon, Input, Skeleton, Textarea } from "@/shared/components/atoms";
import { FormField, Modal, SkeletonRegion } from "@/shared/components/molecules";

import { useJournalDocumentDialog } from "./JournalDocumentDialog.hook";
import type { JournalDocumentDialogProps } from "./JournalDocumentDialog.types";

/**
 * GM form of a document: title, image from the library, the text the players read and the GM notes.
 */
export function JournalDocumentDialog(props: JournalDocumentDialogProps) {
  const {
    formId,
    editing,
    status,
    name,
    body,
    gmNotes,
    picked,
    dirty,
    currentImagePath,
    removeImage,
    nameError,
    error,
    pending,
    busyHandler,
    onNameChange,
    onBodyChange,
    onGmNotesChange,
    onPick,
    onRemoveCurrent,
    onUndoRemove,
    submit,
  } = useJournalDocumentDialog(props);
  return (
    <Modal
      open
      keepsDraft
      dirty={dirty}
      onClose={props.onClose}
      title={editing ? JOURNAL_TEXTS.editTitle : JOURNAL_TEXTS.newDocument}
      size="lg"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={props.onClose}>
            {JOURNAL_TEXTS.cancel}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            size="sm"
            loading={pending}
            disabled={status !== "ready"}
            icon={<Icon name="check" size={14} />}
          >
            {editing ? JOURNAL_TEXTS.save : JOURNAL_TEXTS.create}
          </Button>
        </>
      }
    >
      {status === "loading" ? (
        <SkeletonRegion label={JOURNAL_TEXTS.editTitle} className="grid gap-5">
          {[JOURNAL_TEXTS.documentName, JOURNAL_TEXTS.image, JOURNAL_TEXTS.body].map((label) => (
            <FormField key={label} id={`${formId}-${label}`} label={label}>
              <Skeleton
                shape="block"
                className={label === JOURNAL_TEXTS.documentName ? "h-11 w-full" : "h-28 w-full"}
              />
            </FormField>
          ))}
        </SkeletonRegion>
      ) : (
        <form id={formId} noValidate onSubmit={submit} className="grid gap-5">
          <FormField
            id={`${formId}-name`}
            label={JOURNAL_TEXTS.documentName}
            error={nameError ?? undefined}
          >
            <Input
              id={`${formId}-name`}
              value={name}
              maxLength={JOURNAL_NAME_MAX_LENGTH}
              autoComplete="off"
              invalid={Boolean(nameError)}
              data-autofocus
              onChange={(event) => onNameChange(event.target.value)}
            />
          </FormField>
          <LibraryImageField
            id={`${formId}-image`}
            label={JOURNAL_TEXTS.image}
            hint={JOURNAL_TEXTS.imageHint}
            shape="landscape"
            use="journal"
            value={picked}
            currentPath={currentImagePath}
            removed={removeImage}
            onBusyChange={busyHandler("image")}
            onChange={onPick}
            onRemoveCurrent={onRemoveCurrent}
            onUndoRemove={onUndoRemove}
          />
          <FormField id={`${formId}-body`} label={JOURNAL_TEXTS.body} hint={JOURNAL_TEXTS.bodyHint}>
            <Textarea
              id={`${formId}-body`}
              value={body}
              rows={8}
              maxLength={JOURNAL_TEXT_MAX_LENGTH}
              onChange={(event) => onBodyChange(event.target.value)}
            />
          </FormField>
          <FormField
            id={`${formId}-notes`}
            label={JOURNAL_TEXTS.gmNotes}
            hint={JOURNAL_TEXTS.gmNotesHint}
          >
            <Textarea
              id={`${formId}-notes`}
              value={gmNotes}
              rows={3}
              maxLength={JOURNAL_TEXT_MAX_LENGTH}
              onChange={(event) => onGmNotesChange(event.target.value)}
            />
          </FormField>
          {error && (
            <p role="alert" className="font-sans text-sm text-error">
              {error}
            </p>
          )}
        </form>
      )}
    </Modal>
  );
}
