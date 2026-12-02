"use client";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { Button, Icon } from "@/shared/components/atoms";
import { Modal } from "@/shared/components/molecules";

import { ImageBrowser } from "../ImageBrowser";
import { ImageLibraryDialogs } from "../ImageLibraryDialogs";
import { useImagePickerDialog } from "./ImagePickerDialog.hook";
import type { ImagePickerDialogProps } from "./ImagePickerDialog.types";

/**
 * Picks an image of the library for a sheet, a scene or a token: the same explorer as the page (search,
 * folders, upload into the open folder), images too large for the use greyed out, and "Usar imagem".
 */
export function ImagePickerDialog(props: ImagePickerDialogProps) {
  const {
    title,
    library,
    actions,
    uploads,
    folderId,
    onFolderChange,
    selectedIds,
    onSelect,
    onActivate,
    selected,
    selectedDetail,
    confirm,
  } = useImagePickerDialog(props);
  return (
    <Modal
      open
      onClose={props.onClose}
      title={title}
      description={IMAGE_TEXTS.pickerDescription}
      size="xl"
      footer={
        <>
          {selected && (
            <p className="mr-auto min-w-0 truncate font-sans text-sm text-muted-strong">
              <span className="font-serif text-gold-200">{selected.name}</span>
              <span className="tabular-nums"> · {selectedDetail}</span>
            </p>
          )}
          <Button variant="ghost" size="sm" onClick={props.onClose}>
            {IMAGE_TEXTS.cancel}
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={confirm}
            disabled={!selected}
            icon={<Icon name="check" size={14} />}
          >
            {IMAGE_TEXTS.usePicked}
          </Button>
        </>
      }
    >
      <ImageBrowser
        variant="picker"
        library={library}
        uploads={uploads}
        actions={actions}
        folderId={folderId}
        onFolderChange={onFolderChange}
        selectedIds={selectedIds}
        onSelect={onSelect}
        onActivate={onActivate}
        use={props.use}
      />
      <ImageLibraryDialogs actions={actions} folders={library.folders} />
    </Modal>
  );
}
