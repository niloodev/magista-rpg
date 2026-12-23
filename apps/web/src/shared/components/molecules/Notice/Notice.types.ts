import type { ReactNode } from "react";

export type NoticeTone = "error" | "success";

/** What a screen keeps to show a notice: the text and whether it worked. */
export interface INotice {
  tone: NoticeTone;
  text: string;
}

export interface INoticeAction {
  label: string;
  onSelect: () => void;
}

export interface NoticeProps {
  tone?: NoticeTone;
  children: ReactNode;
  /** What the person can do about it ("Tentar de novo"). */
  action?: INoticeAction;
  onDismiss?: () => void;
}

export interface NoticeRegionProps {
  notice: INotice | null;
  onDismiss: () => void;
}
