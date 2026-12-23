import type { ReactNode } from "react";

export interface HintTriggerProps {
  /** Full meaning, also the accessible name: include the value when `children` shows one. */
  text: string;
  children: ReactNode;
  className?: string;
}
