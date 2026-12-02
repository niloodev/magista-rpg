import type { ReactNode } from "react";

import type { DropPosition } from "@/modules/library/library.types";

export interface ImageRowProps {
  name: string;
  /** Size or another short line under the name. */
  detail: string;
  thumbUrl: string | null;
  inUse: boolean;
  /** Clicking the name (show it to the players in the Arena tab). */
  onOpen: () => void;
  openLabel: string;
  actions?: ReactNode;
  handle?: ReactNode;
  dropPosition?: DropPosition | null;
  dimmed?: boolean;
  /** False draws the name without the `h3` (an inert copy inside a skeleton has no headings). */
  heading?: boolean;
}
