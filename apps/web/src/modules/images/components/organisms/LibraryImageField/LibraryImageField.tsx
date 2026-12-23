"use client";

import Image from "next/image";

import { Button, Icon, Text } from "@/shared/components/atoms";

import { ImagePicker } from "../ImagePicker";
import { FIELD_IMAGE_FIT, FIELD_PREVIEW_CLASSES, FIELD_TEXTS } from "./LibraryImageField.constants";
import { useLibraryImageField } from "./LibraryImageField.hook";
import type { LibraryImageFieldProps } from "./LibraryImageField.types";

/**
 * Image field of the GM forms, library first: the preview in its final shape, the image name and its folder,
 * "Escolher imagem" (the library picker, which also uploads) and "Remover"; a file dropped on it goes to the
 * library and is chosen at once.
 */
export function LibraryImageField(props: LibraryImageFieldProps) {
  const { id, label, hint, shape, use, removed = false, onUndoRemove } = props;
  const {
    previewUrl,
    title,
    detail,
    picking,
    openPicker,
    closePicker,
    onPicked,
    dragging,
    sendingLabel,
    sendingWidth,
    shownError,
    canRemove,
    remove,
    onPreviewError,
    dropHandlers,
  } = useLibraryImageField(props);
  return (
    <div>
      <Text variant="fieldLabel" as="span" id={`${id}-label`} className="mb-1.5 block">
        {label}
      </Text>
      <div
        {...dropHandlers}
        role="group"
        aria-labelledby={`${id}-label`}
        aria-describedby={shownError ? `${id}-hint ${id}-error` : `${id}-hint`}
        className={`flex items-center gap-4 border border-dashed p-3 transition-[border-color,background-color] duration-300 ${dragging ? "border-teal-400 bg-teal-900/30" : "border-primary/30 bg-black/30"}`}
      >
        <span
          className={`relative flex shrink-0 items-center justify-center overflow-hidden ${FIELD_PREVIEW_CLASSES[shape]}`}
        >
          {previewUrl ? (
            <Image
              src={previewUrl}
              alt={FIELD_TEXTS.preview(label)}
              fill
              unoptimized
              sizes="112px"
              onError={onPreviewError}
              className={FIELD_IMAGE_FIT[shape]}
            />
          ) : (
            <Icon name="images" size={22} aria-hidden="true" className="text-muted-strong" />
          )}
        </span>
        <div className="grid min-w-0 flex-1 gap-1.5">
          <p
            className={`truncate font-serif text-[15px] tracking-wide ${removed ? "text-muted-strong line-through" : "text-foreground"}`}
            title={title}
          >
            {title}
          </p>
          {detail && !removed && (
            <p className="truncate font-sans text-xs text-muted-strong tabular-nums" title={detail}>
              {detail}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={openPicker}
              icon={<Icon name="images" size={14} />}
            >
              {canRemove ? FIELD_TEXTS.change : FIELD_TEXTS.choose}
              <span className="sr-only">: {label}</span>
            </Button>
            {removed && onUndoRemove ? (
              <Button variant="ghost" size="sm" onClick={onUndoRemove}>
                {FIELD_TEXTS.undo}
                <span className="sr-only">: {label}</span>
              </Button>
            ) : (
              canRemove && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={remove}
                  icon={<Icon name="trash-2" size={14} />}
                >
                  {FIELD_TEXTS.remove}
                  <span className="sr-only">: {label}</span>
                </Button>
              )
            )}
          </div>
          {sendingLabel ? (
            <div role="status" className="grid gap-1">
              <span className="font-sans text-xs text-gold-300 tabular-nums">{sendingLabel}</span>
              <span className="block h-1 w-full bg-white/10" aria-hidden="true">
                <span
                  className="block h-full bg-gradient-to-r from-ruby-600 to-gold-400 transition-[width] duration-200"
                  style={{ width: sendingWidth }}
                />
              </span>
            </div>
          ) : (
            <p className="font-sans text-xs text-muted-strong">
              {dragging ? FIELD_TEXTS.dropActive : removed ? FIELD_TEXTS.removed : FIELD_TEXTS.drop}
            </p>
          )}
        </div>
      </div>
      <p id={`${id}-hint`} className="mt-1.5 font-sans text-[13px] text-muted-strong">
        {hint}
      </p>
      {shownError && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 font-sans text-[13px] font-semibold text-error"
        >
          {shownError}
        </p>
      )}
      {picking && <ImagePicker use={use} onPick={onPicked} onClose={closePicker} />}
    </div>
  );
}
