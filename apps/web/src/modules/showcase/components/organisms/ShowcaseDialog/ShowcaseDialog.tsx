"use client";

import { SHOWCASE_TITLE_MAX_LENGTH } from "@magista/shared";
import Image from "next/image";

import {
  SHOWCASE_ACCOUNT_SKELETON_ROWS,
  SHOWCASE_TEXTS,
} from "@/modules/showcase/showcase.constants";
import { Button, Checkbox, Icon, Input } from "@/shared/components/atoms";
import { AccountChecklist, FormField, Modal } from "@/shared/components/molecules";

import { useShowcaseDialog } from "./ShowcaseDialog.hook";
import type { ShowcaseDialogProps } from "./ShowcaseDialog.types";

/**
 * GM dialog to show a library image: the preview, an optional title and who sees it (the whole table or the
 * players checked).
 */
export function ShowcaseDialog(props: ShowcaseDialogProps) {
  const {
    formId,
    previewUrl,
    title,
    onTitleChange,
    everyone,
    onEveryoneChange,
    players,
    selected,
    toggle,
    accountsLoading,
    error,
    pending,
    submit,
  } = useShowcaseDialog(props);
  return (
    <Modal
      open
      keepsDraft
      onClose={props.onClose}
      title={SHOWCASE_TEXTS.dialogTitle}
      description={SHOWCASE_TEXTS.dialogDescription}
      size="md"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={props.onClose}>
            {SHOWCASE_TEXTS.cancel}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            size="sm"
            loading={pending}
            icon={<Icon name="presentation" size={14} />}
          >
            {SHOWCASE_TEXTS.show}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="grid gap-5">
        <div className="magista-checker relative aspect-video w-full overflow-hidden border border-white/10">
          {previewUrl && (
            <Image
              src={previewUrl}
              alt={props.image.name}
              fill
              sizes="600px"
              unoptimized
              className="object-contain"
            />
          )}
        </div>
        <FormField
          id={`${formId}-title`}
          label={SHOWCASE_TEXTS.titleLabel}
          hint={SHOWCASE_TEXTS.titleHint}
        >
          <Input
            id={`${formId}-title`}
            value={title}
            maxLength={SHOWCASE_TITLE_MAX_LENGTH}
            autoComplete="off"
            data-autofocus
            onChange={(event) => onTitleChange(event.target.value)}
          />
        </FormField>
        <div className="grid gap-3 bg-black/30 p-4">
          <Checkbox
            checked={everyone}
            onCheckedChange={onEveryoneChange}
            tone="teal"
            label={SHOWCASE_TEXTS.everyone}
          />
          {!everyone && (
            <AccountChecklist
              accounts={players}
              selected={selected}
              onToggle={toggle}
              legend={SHOWCASE_TEXTS.players}
              emptyLabel={SHOWCASE_TEXTS.noPlayers}
              loadingRows={accountsLoading ? SHOWCASE_ACCOUNT_SKELETON_ROWS : undefined}
            />
          )}
        </div>
        {error && (
          <p role="alert" className="font-sans text-sm text-error">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
