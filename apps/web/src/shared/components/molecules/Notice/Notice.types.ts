import type { ReactNode } from "react";

export type NoticeTone = "error" | "success";

/** What a screen keeps to show a notice: the text and whether it worked. */
export interface INotice {
  tone: NoticeTone;
  text: string;
}

export interface NoticeProps {
  tone?: NoticeTone;
  children: ReactNode;
  onDismiss?: () => void;
}
