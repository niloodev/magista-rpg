"use client";

import { LibraryImageField } from "@/modules/images/components/organisms/LibraryImageField";
import { CHARACTER_IMAGE_FIELDS, TOKEN_STYLE_TEXTS } from "@/modules/library/library.constants";
import { Button, Checkbox, Icon } from "@/shared/components/atoms";
import { Modal, TokenStyleChoice } from "@/shared/components/molecules";

import { useCharacterImagesDialog } from "./CharacterImagesDialog.hook";
import type { CharacterImagesDialogProps } from "./CharacterImagesDialog.types";

export function CharacterImagesDialog(props: CharacterImagesDialogProps) {
  const {
    formId,
    drafts,
    dirty,
    formError,
    pending,
    style,
    figureDisabled,
    onStyleChange,
    showName,
    onShowNameChange,
    isRemoved,
    savedOf,
    previewOf,
    onPick,
    onRemoveCurrent,
    onUndoRemove,
    submit,
    busy,
    busyHandler,
  } = useCharacterImagesDialog(props);
  return (
    <Modal
      open
      keepsDraft
      dirty={dirty}
      onClose={props.onClose}
      title="Imagens"
      description={`Avatar, arte e token de ${props.characterName}.`}
      size="md"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={props.onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            size="sm"
            loading={pending || busy}
            icon={<Icon name="check" size={14} />}
          >
            Salvar imagens
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={submit}
        className="grid grid-cols-[minmax(0,1fr)] gap-6"
      >
        {CHARACTER_IMAGE_FIELDS.map((field) => (
          <div key={field.kind} className="grid gap-2 border border-white/10 bg-black/30 p-4">
            <LibraryImageField
              id={`${formId}-${field.kind}`}
              label={field.label}
              hint={field.description}
              shape={field.shape}
              use={field.kind}
              onBusyChange={busyHandler(field.kind)}
              value={drafts[field.kind].picked}
              currentPath={savedOf(field.kind)}
              removed={isRemoved(field.kind)}
              error={drafts[field.kind].error}
              onChange={(image) => onPick(field.kind, image)}
              onRemoveCurrent={() => onRemoveCurrent(field.kind)}
              onUndoRemove={() => onUndoRemove(field.kind)}
            />
          </div>
        ))}
        <div className="grid gap-4 border border-white/10 bg-black/30 p-4">
          <TokenStyleChoice
            id={`${formId}-style`}
            legend={TOKEN_STYLE_TEXTS.legend}
            value={style}
            onChange={onStyleChange}
            portraitUrl={previewOf("avatar") ?? previewOf("art")}
            figureUrl={previewOf("figure")}
            figureDisabledReason={figureDisabled ? TOKEN_STYLE_TEXTS.needsFigure : null}
          />
          <div className="grid gap-1">
            <Checkbox
              checked={showName}
              onCheckedChange={onShowNameChange}
              label={TOKEN_STYLE_TEXTS.showName}
              className="min-h-11"
            />
            <p className="font-sans text-[13px] text-muted-strong">
              {TOKEN_STYLE_TEXTS.showNameHint}
            </p>
          </div>
        </div>
        {formError && (
          <p role="alert" className="font-sans text-[13px] font-semibold text-error">
            {formError}
          </p>
        )}
      </form>
    </Modal>
  );
}
