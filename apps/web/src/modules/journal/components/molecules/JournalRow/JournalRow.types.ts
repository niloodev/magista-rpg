import type { ReactNode } from "react";

import type { DropPosition } from "@/modules/library/library.types";

export interface JournalRowProps {
  name: string;
  /** Small version of the document image, or null to show the journal icon. */
  thumbUrl: string | null;
  /** Who sees it, for the GM (null for players). */
  audience: string | null;
  /** Some player sees it (the audience shows in teal). */
  shared: boolean;
  /** The document is the one open in the reading pane. */
  selected?: boolean;
  onOpen: () => void;
  actions?: ReactNode;
  handle?: ReactNode;
  dropPosition?: DropPosition | null;
  dimmed?: boolean;
  /** False draws the name without the `h3` (an inert copy inside a skeleton has no headings). */
  heading?: boolean;
}
