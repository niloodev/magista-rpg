"use client";

import { Button, Icon } from "@/shared/components/atoms";
import { Modal } from "@/shared/components/molecules/Modal";
import { usePendingAction } from "@/shared/hooks";

import type { ConfirmDialogProps } from "./ConfirmDialog.types";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  icon = "trash-2",
  tone = "destructive",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { pending, run } = usePendingAction(onConfirm);
  return (
    <Modal
      open={open}
      onClose={onCancel}
      locked={pending}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onCancel} disabled={pending} data-autofocus>
            Cancelar
          </Button>
          <Button
            variant={tone}
            size="sm"
            onClick={run}
            loading={pending}
            icon={<Icon name={icon} size={14} />}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="font-sans text-[15px] leading-relaxed text-muted-strong">{message}</p>
    </Modal>
  );
}
