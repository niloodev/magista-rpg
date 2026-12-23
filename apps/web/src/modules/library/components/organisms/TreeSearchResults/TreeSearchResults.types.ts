import type { IFolder } from "@magista/shared";

import type { ITreeLeaf } from "@/modules/library/library.types";

import type { FolderTreeProps } from "../FolderTree";

export interface TreeSearchResultsProps<L extends ITreeLeaf> extends Pick<
  FolderTreeProps<L>,
  "leaves" | "renderLeaf"
> {
  folders: IFolder[];
  query: string;
  /** "3 cenas encontradas" / "Nenhuma cena encontrada." */
  resultLabel: (count: number) => string;
}
