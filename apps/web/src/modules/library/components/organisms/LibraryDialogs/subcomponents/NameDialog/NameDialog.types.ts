import type { CharacterImageKind, ILibraryImage } from "@magista/shared";

import type { SelectOption } from "@/shared/components/atoms";

/** Images chosen in the library for the new sheet. */
export type INameDialogImages = Record<CharacterImageKind, ILibraryImage | null>;

export interface INameDialogValues {
  name: string;
  folderId: string | null;
  images: INameDialogImages;
}

export interface NameDialogProps {
  title: string;
  label: string;
  submitLabel: string;
  initialName: string;
  maxLength: number;
  folderOptions?: SelectOption[];
  initialFolderId?: string | null;
  /** Shows the optional AVATAR, ART and isometric FIGURE fields (creating a character). */
  withImages?: boolean;
  onSubmit: (values: INameDialogValues) => Promise<string | null>;
  onClose: () => void;
}
