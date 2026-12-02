"use client";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { Button, Icon, Input } from "@/shared/components/atoms";
import { FormField, Modal } from "@/shared/components/molecules";

import { useImageNameDialog } from "./ImageNameDialog.hook";
import type { ImageNameDialogProps } from "./ImageNameDialog.types";

export function ImageNameDialog({
  title,
  label,
  submitLabel,
  initialName,
  maxLength,
  onSubmit,
  onClose,
}: ImageNameDialogProps) {
  const { formId, name, error, pending, onNameChange, submit } = useImageNameDialog({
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
            {IMAGE_TEXTS.cancel}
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
        <FormField id={`${formId}-name`} label={label} error={error ?? undefined}>
          <Input
            id={`${formId}-name`}
            value={name}
            maxLength={maxLength}
            autoComplete="off"
            invalid={Boolean(error)}
            onChange={(event) => onNameChange(event.target.value)}
          />
        </FormField>
      </form>
    </Modal>
  );
}
