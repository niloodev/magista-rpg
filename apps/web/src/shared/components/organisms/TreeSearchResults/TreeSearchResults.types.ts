import type { IFolder } from "@magista/shared";

import type { ITreeLeaf } from "@/shared/tree";

import type { FolderTreeProps } from "../FolderTree";

export interface TreeSearchResultsProps<L extends ITreeLeaf> extends Pick<
  FolderTreeProps<L>,
  "leaves" | "renderLeaf"
> {
  folders: IFolder[];
  query: string;
  /** "3 cenas encontradas" / "Nenhuma cena encontrada." */
  resultLabel: (count: number) => string;
  /** Where a leaf outside every folder is ("Todas as cenas"). */
  rootLabel: string;
}
