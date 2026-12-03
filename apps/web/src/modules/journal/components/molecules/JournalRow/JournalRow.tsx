import Image from "next/image";

import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import { DropIndicator } from "@/modules/library/components/molecules";
import { Icon } from "@/shared/components/atoms";
import { ACTION_MENU_AREA } from "@/shared/components/molecules";

import type { JournalRowProps } from "./JournalRow.types";

/**
 * A document in the journal tree: image thumbnail (or the journal icon), title and, for the GM, who sees it.
 * Clicking the title opens the document.
 */
export function JournalRow({
  name,
  thumbUrl,
  audience,
  shared,
  selected = false,
  onOpen,
  actions,
  handle,
  dropPosition = null,
  dimmed = false,
  heading = true,
}: JournalRowProps) {
  const Title = heading ? "h3" : "div";
  return (
    <div
      {...ACTION_MENU_AREA}
      className={`group relative flex min-h-14 items-center gap-2.5 border py-1.5 pr-1.5 pl-1.5 transition-[border-color,background-color,opacity] duration-200 focus-within:z-20 focus-within:border-primary/60 hover:border-primary/50 ${selected ? "border-gold-400/60 bg-[linear-gradient(90deg,rgba(120,72,6,0.22),rgba(0,0,0,0.5))]" : "border-white/10 bg-gradient-to-r from-void-700/70 to-black/50"} ${dimmed ? "opacity-40" : ""}`}
    >
      {dropPosition && dropPosition !== "inside" && <DropIndicator position={dropPosition} />}
      {handle}
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-white/10 bg-void-800">
        {thumbUrl ? (
          <Image
            src={thumbUrl}
            alt=""
            fill
            sizes="40px"
            unoptimized
            loading="lazy"
            decoding="async"
            draggable={false}
            className="object-cover"
          />
        ) : (
          <Icon name="book-open-text" size={18} aria-hidden="true" className="text-muted-strong" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <Title className="truncate font-serif text-[15px] tracking-wide text-foreground">
          <button
            type="button"
            onClick={onOpen}
            aria-current={selected ? "true" : undefined}
            aria-label={JOURNAL_TEXTS.openDocument(name)}
            title={name}
            className="block max-w-full cursor-pointer truncate text-left after:absolute after:inset-0 after:z-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ruby-400 focus-visible:after:outline-solid"
          >
            {name}
          </button>
        </Title>
        {audience && (
          <p
            className={`flex items-center gap-1.5 font-sans text-xs ${shared ? "font-semibold text-teal-300" : "text-muted-strong"}`}
          >
            <Icon name={shared ? "users" : "lock"} size={12} aria-hidden="true" />
            {audience}
          </p>
        )}
      </div>
      {actions && <div className="relative z-10 flex items-center">{actions}</div>}
    </div>
  );
}
