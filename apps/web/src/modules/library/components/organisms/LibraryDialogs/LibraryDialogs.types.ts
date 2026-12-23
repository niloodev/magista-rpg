import type { LibraryDialog } from "@/modules/library/library.types";
import type { INotice } from "@/shared/components/molecules";

export interface LibraryDialogsProps {
  dialog: LibraryDialog | null;
  onOpen: (dialog: LibraryDialog) => void;
  onClose: () => void;
  onChanged: () => Promise<void>;
  onNotice: (notice: INotice) => void;
  onExpandFolders: (folderIds: string[]) => void;
}
