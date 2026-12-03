import type { ReactNode } from "react";

import type { IconName } from "@/shared/components/atoms";
import type { ITooltipAnchor } from "@/shared/components/molecules/Tooltip";

export interface TabItem<K extends string> {
  key: K;
  label: string;
  icon?: IconName;
  /** Round portrait drawn in place of the icon (docked sheets). */
  portrait?: string | null;
  className?: string;
}

export interface TabsProps<K extends string> {
  items: TabItem<K>[];
  active: K;
  onChange: (key: K) => void;
  label: string;
  idPrefix: string;
  /** Smaller tabs for narrow panels (sidebars). */
  dense?: boolean;
  /** Decide the narrow and wide layouts by the nearest `@container` instead of the screen (takes precedence over `dense`). */
  container?: boolean;
  /** Only the icon (or portrait) shows; the label stays for screen readers and appears in a tooltip on hover or keyboard focus. */
  iconOnly?: boolean;
}

export interface TabPanelProps {
  idPrefix: string;
  tabKey: string;
  active: boolean;
  children: ReactNode;
  className?: string;
}

/** Tooltip of the hovered or keyboard-focused icon-only tab. */
export interface ITabTooltip {
  text: string;
  anchor: ITooltipAnchor;
}
