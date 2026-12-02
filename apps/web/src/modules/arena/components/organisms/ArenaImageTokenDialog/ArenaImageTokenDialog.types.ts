import type { ILibraryImage, TokenStyle } from "@magista/shared";

export interface ArenaImageTokenDialogProps {
  /** Images dropped on the map (already checked for type and size). */
  files: File[];
  /** Library images dropped on the map (or placed from the Imagens tab), after the files. */
  images: ILibraryImage[];
  /** Creates the tokens; resolves to an error message (shown in the form alert) or null. */
  onSubmit: (names: string[], style: TokenStyle) => Promise<string | null>;
  onClose: () => void;
}
