"use client";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { Button, Icon, Select } from "@/shared/components/atoms";
import { FormField, Modal } from "@/shared/components/molecules";

import { useImageMoveDialog } from "./ImageMoveDialog.hook";
import type { ImageMoveDialogProps } from "./ImageMoveDialog.types";

export function ImageMoveDialog(props: ImageMoveDialogProps) {
  const { formId, value, options, error, pending, onChange, submit } = useImageMoveDialog(props);
  return (
    <Modal
      open
      onClose={props.onClose}
      title={IMAGE_TEXTS.moveTitle(props.images.length)}
      description={props.images.length === 1 ? props.images[0]?.name : undefined}
      size="sm"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={props.onClose}>
            {IMAGE_TEXTS.cancel}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            size="sm"
            loading={pending}
            icon={<Icon name="folder-input" size={14} />}
          >
            {IMAGE_TEXTS.moveSubmit}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit}>
        <FormField id={`${formId}-folder`} label={IMAGE_TEXTS.moveTo} error={error ?? undefined}>
          <Select
            id={`${formId}-folder`}
            value={value}
            onValueChange={onChange}
            options={options}
            data-autofocus
          />
        </FormField>
      </form>
    </Modal>
  );
}
