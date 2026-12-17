import type { ReactNode } from "react";

export interface AuthPanelProps {
  title: string;
  description: string;
  children?: ReactNode;
  /** Moves the focus to the title, for panels that replace the one the visitor was using. */
  focusTitle?: boolean;
  /** Link at the bottom of the panel; defaults to the login. */
  link?: { href: string; label: string };
}
