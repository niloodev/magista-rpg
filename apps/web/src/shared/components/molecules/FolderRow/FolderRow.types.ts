import type { DropPosition } from "@/shared/tree";
import type { ReactNode } from "react";

export interface FolderRowProps {
  name: string;
  summary: string;
  expanded: boolean;
  groupId: string;
  onToggle: () => void;
  actions?: ReactNode;
  handle?: ReactNode;
  dropPosition?: DropPosition | null;
  dimmed?: boolean;
}
