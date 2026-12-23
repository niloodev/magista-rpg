import type { DropPosition } from "@/shared/tree";

import type { ITreeLeafView } from "../../FolderTree.types";
import type { DragHandleProps } from "../DragHandle";

export interface TreeLeafContentProps {
  leaf: ITreeLeafView;
  handleProps: Omit<DragHandleProps, "label">;
  dropPosition: DropPosition | null;
  dimmed: boolean;
}
