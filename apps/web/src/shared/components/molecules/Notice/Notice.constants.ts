import type { IconName } from "@/shared/components/atoms";

import type { NoticeTone } from "./Notice.types";

export const NOTICE_TONES: Record<
  NoticeTone,
  { icon: IconName; role: "alert" | "status"; className: string; iconClassName: string }
> = {
  error: {
    icon: "circle-x",
    role: "alert",
    className: "border-destructive/50 border-l-destructive text-accent-text",
    iconClassName: "text-error",
  },
  success: {
    icon: "check",
    role: "status",
    className: "border-teal-500/40 border-l-teal-400 text-teal-200",
    iconClassName: "text-teal-400",
  },
};

export const NOTICE_DISMISS_LABEL = "Fechar aviso";
