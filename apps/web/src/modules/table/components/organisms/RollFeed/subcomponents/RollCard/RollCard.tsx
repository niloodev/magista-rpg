import Image from "next/image";
import { memo } from "react";

import { toMediaUrl } from "@/core/services/http";
import {
  CRITICAL_BADGE_LABEL,
  JOURNAL_CARD_LABEL,
  ROLL_CARD_STYLES,
  ROLLED_BY_GM_LABEL,
  ROLL_KIND_ICONS,
  SHOWCASE_CARD_LABEL,
} from "@/modules/table/table.constants";
import { hasCritical, splitNotes } from "@/modules/table/table.utils";
import { Avatar, Icon } from "@/shared/components/atoms";
import { ExpandableText } from "@/shared/components/molecules";

import { useRollCard } from "./RollCard.hook";
import type { RollCardProps } from "./RollCard.types";
import { formatTime } from "./RollCard.utils";
import { RollRow } from "./subcomponents";

export const RollCard = memo(function RollCard({ roll }: RollCardProps) {
  const notes = splitNotes(roll.notes);
  const critical = hasCritical(roll.rows);
  const variant = critical ? "critical" : roll.kind === "levelUp" ? "levelUp" : "normal";
  const { openImage, imageUrl, onImageError, openDocument, documentThumbUrl } = useRollCard(roll);
  const byGmCard = Boolean(roll.image || roll.document);
  return (
    <li
      className={`animate-roll-in relative shrink-0 overflow-hidden border transition-colors ${ROLL_CARD_STYLES[variant]}`}
    >
      <div className="flex items-center gap-3 border-b border-white/10 px-3 py-2">
        <Avatar src={toMediaUrl(roll.portraitUrl)} name={roll.characterName} size="sm" decorative />
        <div className="min-w-0 flex-1">
          <p className="truncate font-sans text-sm font-semibold text-foreground">
            {roll.characterName}
          </p>
          {roll.rolledByGm && !byGmCard && (
            <p className="truncate font-sans text-xs text-teal-300">{ROLLED_BY_GM_LABEL}</p>
          )}
        </div>
        {critical && (
          <span className="flex items-center gap-1 border border-gold-400/70 bg-gold-500/20 px-2 py-1 font-sans text-xs font-bold tracking-widest text-gold-200 uppercase">
            <Icon name="crown" size={14} /> {CRITICAL_BADGE_LABEL}
          </span>
        )}
        <time dateTime={roll.createdAt} className="font-sans text-xs text-muted-strong">
          {formatTime(roll.createdAt)}
        </time>
      </div>
      <div className="relative space-y-3 p-3">
        <p
          className={`flex min-w-0 items-center gap-2 font-sans text-[15px] font-bold tracking-wide ${critical || byGmCard ? "text-gold-300" : roll.kind === "levelUp" ? "text-teal-300" : "text-accent-text"}`}
        >
          <Icon name={ROLL_KIND_ICONS[roll.kind]} size={16} />
          <span className="truncate">{roll.title}</span>
          <span className="shrink-0 font-normal text-xs tracking-wider text-muted-strong uppercase">
            {roll.subtitle}
          </span>
        </p>
        {roll.image && (
          <button
            type="button"
            onClick={openImage}
            aria-label={`${SHOWCASE_CARD_LABEL}: ${roll.title}`}
            className="magista-checker relative block aspect-video w-full cursor-pointer overflow-hidden border border-white/10 transition-colors hover:border-gold-400/60"
          >
            {imageUrl ? (
              <Image
                src={imageUrl}
                alt=""
                fill
                sizes="320px"
                unoptimized
                loading="lazy"
                decoding="async"
                onError={onImageError}
                className="object-contain"
              />
            ) : (
              <span className="flex h-full items-center justify-center">
                <Icon name="image" size={24} aria-hidden="true" className="text-muted-strong" />
              </span>
            )}
            <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-black/75 py-1.5 font-sans text-xs font-semibold tracking-wider text-gold-300 uppercase">
              <Icon name="eye" size={14} aria-hidden="true" />
              {SHOWCASE_CARD_LABEL}
            </span>
          </button>
        )}
        {roll.document && (
          <button
            type="button"
            onClick={openDocument}
            aria-label={`${JOURNAL_CARD_LABEL}: ${roll.title}`}
            className="flex min-h-11 w-full cursor-pointer items-center gap-3 border border-white/10 bg-black/40 p-1.5 text-left transition-colors hover:border-gold-400/60"
          >
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-white/10 bg-void-800">
              {documentThumbUrl ? (
                <Image
                  src={documentThumbUrl}
                  alt=""
                  fill
                  sizes="40px"
                  unoptimized
                  loading="lazy"
                  decoding="async"
                  className="object-cover"
                />
              ) : (
                <Icon
                  name="book-open-text"
                  size={18}
                  aria-hidden="true"
                  className="text-muted-strong"
                />
              )}
            </span>
            <span className="flex items-center gap-2 font-sans text-xs font-semibold tracking-wider text-gold-300 uppercase">
              <Icon name="eye" size={14} aria-hidden="true" />
              {JOURNAL_CARD_LABEL}
            </span>
          </button>
        )}
        {roll.rows.map((row, index) => (
          <RollRow key={row.label} row={row} primary={index === 0} />
        ))}
        {notes.short.length > 0 && (
          <ul className="space-y-1 border-t border-white/10 pt-2">
            {notes.short.map((note) => (
              <li key={note} className="font-sans text-[13px] leading-snug text-muted-strong">
                {note}
              </li>
            ))}
          </ul>
        )}
        {notes.long.map((note) => (
          <ExpandableText
            key={note}
            text={note}
            collapsedHeight={48}
            className="border-t border-white/10 pt-2 text-sm"
          />
        ))}
      </div>
    </li>
  );
});
