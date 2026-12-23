import type { ButtonHTMLAttributes } from "react";

import type { IconName } from "@/shared/components/atoms";

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-label" | "title" | "children"
> {
  icon: IconName;
  iconSize?: number;
  /** Accessible name, also shown in the tooltip. */
  label: string;
  /** Shorter text for the tooltip, when the name says more than the eye needs. */
  tooltip?: string;
}
