import { Button, Icon } from "@/shared/components/atoms";

import { NOTICE_DISMISS_LABEL, NOTICE_TONES } from "./Notice.constants";
import type { NoticeProps, NoticeRegionProps } from "./Notice.types";

/**
 * A success notice in a live region that is always mounted (some screen readers only read what changes inside
 * one) and an error as an alert. Takes no space while there is nothing to say.
 */
export function NoticeRegion({ notice, onDismiss }: NoticeRegionProps) {
  const view = notice && (
    <Notice tone={notice.tone} onDismiss={onDismiss}>
      {notice.text}
    </Notice>
  );
  return (
    <>
      {notice?.tone === "error" && view}
      <div role="status" className="contents">
        {notice?.tone === "success" && view}
      </div>
    </>
  );
}

/** The answer to something the person just did, above the list it is about: what failed, or what worked. */
export function Notice({ tone = "error", children, action, onDismiss }: NoticeProps) {
  const style = NOTICE_TONES[tone];
  return (
    <div
      role={style.role}
      className={`flex min-h-11 items-center gap-2.5 border border-l-2 bg-black/40 py-1.5 pl-3 font-sans text-sm ${onDismiss ? "pr-1.5" : "pr-3"} ${style.className}`}
    >
      <Icon
        name={style.icon}
        size={16}
        aria-hidden="true"
        className={`shrink-0 ${style.iconClassName}`}
      />
      <p className="min-w-0 flex-1">{children}</p>
      {action && (
        <Button variant="secondary" size="sm" onClick={action.onSelect} className="shrink-0">
          {action.label}
        </Button>
      )}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={NOTICE_DISMISS_LABEL}
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center text-muted-strong transition-colors hover:text-foreground"
        >
          <Icon name="x" size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
