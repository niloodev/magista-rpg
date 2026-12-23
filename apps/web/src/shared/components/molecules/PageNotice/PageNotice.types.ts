import type { ReactNode } from "react";

export interface PageNoticeProps {
  title: string;
  description: string;
  /** Announces the notice as soon as it shows up (errors). */
  alert?: boolean;
  children?: ReactNode;
}
