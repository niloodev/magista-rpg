"use client";

import { FOLDER_NAME_MAX_LENGTH, IMAGE_NAME_MAX_LENGTH } from "@magista/shared";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { ConfirmDialog } from "@/shared/components/molecules";

import { ImageDeleteDialog } from "../ImageDeleteDialog";
import { ImageMoveDialog } from "../ImageMoveDialog";
import { ImageNameDialog } from "../ImageNameDialog";
import type { ImageLibraryDialogsProps } from "./ImageLibraryDialogs.types";

/**
 * Every dialog of the image library actions, driven by `useImageActions`.
 */
export function ImageLibraryDialogs({ actions, folders }: ImageLibraryDialogsProps) {
  const { dialog, close, usages, submitName, submitMove, confirmDelete } = actions;
  return (
    <>
      {dialog?.type === "createFolder" && (
        <ImageNameDialog
          title={IMAGE_TEXTS.newFolder}
          label={IMAGE_TEXTS.folderName}
          submitLabel={IMAGE_TEXTS.create}
          maxLength={FOLDER_NAME_MAX_LENGTH}
          onSubmit={submitName}
          onClose={close}
        />
      )}
      {dialog?.type === "renameFolder" && (
        <ImageNameDialog
          title={IMAGE_TEXTS.rename}
          label={IMAGE_TEXTS.folderName}
          submitLabel={IMAGE_TEXTS.save}
          initialName={dialog.folder.name}
          maxLength={FOLDER_NAME_MAX_LENGTH}
          onSubmit={submitName}
          onClose={close}
        />
      )}
      {dialog?.type === "renameImage" && (
        <ImageNameDialog
          title={IMAGE_TEXTS.rename}
          label={IMAGE_TEXTS.imageName}
          submitLabel={IMAGE_TEXTS.save}
          initialName={dialog.image.name}
          maxLength={IMAGE_NAME_MAX_LENGTH}
          onSubmit={submitName}
          onClose={close}
        />
      )}
      {dialog?.type === "moveImages" && (
        <ImageMoveDialog
          images={dialog.images}
          folders={folders}
          onSubmit={submitMove}
          onClose={close}
        />
      )}
      {dialog?.type === "deleteImage" && (
        <ImageDeleteDialog
          image={dialog.image}
          usages={usages}
          error={dialog.error}
          onConfirm={confirmDelete}
          onCancel={close}
        />
      )}
      <ConfirmDialog
        open={dialog?.type === "deleteFolder"}
        title={
          dialog?.type === "deleteFolder" ? IMAGE_TEXTS.deleteFolderTitle(dialog.folder.name) : ""
        }
        message={IMAGE_TEXTS.deleteFolderMessage}
        confirmLabel={IMAGE_TEXTS.remove}
        onConfirm={confirmDelete}
        onCancel={close}
      />
    </>
  );
}
