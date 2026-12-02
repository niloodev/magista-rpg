import type { IFolder, ILibraryImage } from "@magista/shared";

export interface ImageMoveDialogProps {
  images: ILibraryImage[];
  folders: IFolder[];
  onSubmit: (folderId: string | null) => Promise<string | null>;
  onClose: () => void;
}
