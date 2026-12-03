"use client";

import { FOLDER_NAME_MAX_LENGTH } from "@magista/shared";

import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import { Button, Icon, Input } from "@/shared/components/atoms";
import { FormField, Modal } from "@/shared/components/molecules";

import { useJournalFolderDialog } from "./JournalFolderDialog.hook";
import type { JournalFolderDialogProps } from "./JournalFolderDialog.types";

export function JournalFolderDialog({
  title,
  submitLabel,
  initialName,
  onSubmit,
  onClose,
}: JournalFolderDialogProps) {
  const { formId, name, error, pending, onNameChange, submit } = useJournalFolderDialog({
    initialName,
    onSubmit,
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {JOURNAL_TEXTS.cancel}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            size="sm"
            loading={pending}
            icon={<Icon name="check" size={14} />}
          >
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit}>
        <FormField
          id={`${formId}-name`}
          label={JOURNAL_TEXTS.folderName}
          error={error ?? undefined}
        >
          <Input
            id={`${formId}-name`}
            value={name}
            maxLength={FOLDER_NAME_MAX_LENGTH}
            autoComplete="off"
            invalid={Boolean(error)}
            onChange={(event) => onNameChange(event.target.value)}
          />
        </FormField>
      </form>
    </Modal>
  );
}
