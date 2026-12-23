"use client";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { Button, Icon } from "@/shared/components/atoms";
import { Modal, Notice } from "@/shared/components/molecules";

import { ImageUsageList } from "../../molecules";
import { useImageDeleteDialog } from "./ImageDeleteDialog.hook";
import type { ImageDeleteDialogProps } from "./ImageDeleteDialog.types";

/**
 * Confirms deleting a library image. An image in use lists where (sheets, scenes, tokens) and cannot be
 * deleted until it is swapped there; the focus starts on Cancelar.
 */
export function ImageDeleteDialog({
  image,
  usages,
  error,
  onConfirm,
  onCancel,
}: ImageDeleteDialogProps) {
  const { inUse, canDelete, pending, confirm } = useImageDeleteDialog({
    image,
    usages,
    onConfirm,
  });
  return (
    <Modal
      open
      onClose={onCancel}
      locked={pending}
      title={IMAGE_TEXTS.deleteImageTitle(image.name)}
      size="sm"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onCancel} disabled={pending} data-autofocus>
            {IMAGE_TEXTS.cancel}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={confirm}
            loading={pending}
            disabled={!canDelete}
            icon={<Icon name="trash-2" size={14} />}
          >
            {IMAGE_TEXTS.remove}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        {error && <Notice>{error}</Notice>}
        <p className="font-sans text-[15px] leading-relaxed text-muted-strong">
          {inUse ? IMAGE_TEXTS.inUseBlocked : IMAGE_TEXTS.deleteImageMessage}
        </p>
        <ImageUsageList usages={usages} />
      </div>
    </Modal>
  );
}
