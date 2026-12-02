import type { ILibraryImage, TokenStyle } from "@magista/shared";

export interface NpcTokenDialogProps {
  /** Creates the token; resolves to an error message (shown in the form alert) or null. */
  onSubmit: (
    name: string,
    image: ILibraryImage | null,
    style: TokenStyle,
  ) => Promise<string | null>;
  onClose: () => void;
}
