"use client";

import Image from "next/image";

import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import { Icon, RichText } from "@/shared/components/atoms";

import { useJournalDocumentView } from "./JournalDocumentView.hook";
import type { JournalDocumentViewProps } from "./JournalDocumentView.types";

/**
 * A document to read: the title (in the page), the image (opens the full screen viewer), the text and, for
 * the GM, the notes only they see.
 */
export function JournalDocumentView(props: JournalDocumentViewProps) {
  const { document, withTitle = false } = props;
  const { imageUrl, ratio, viewImage } = useJournalDocumentView(props);
  return (
    <article className="flex flex-col gap-5">
      {withTitle && (
        <h2 className="font-serif text-2xl tracking-wide break-words text-gold-200">
          {document.name}
        </h2>
      )}
      {imageUrl && (
        <button
          type="button"
          onClick={viewImage}
          className="group relative block w-full cursor-zoom-in overflow-hidden border border-white/10 magista-checker"
          style={{ aspectRatio: ratio }}
        >
          <Image
            src={imageUrl}
            alt={document.name}
            fill
            sizes="(min-width: 1024px) 640px, 100vw"
            unoptimized
            className="object-contain"
          />
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-black/70 py-2 font-sans text-xs font-semibold tracking-wider text-foreground uppercase opacity-90 transition-opacity group-hover:opacity-100">
            <Icon name="maximize" size={14} aria-hidden="true" />
            {JOURNAL_TEXTS.viewImage}
          </span>
        </button>
      )}
      {document.body.trim() ? (
        <RichText
          text={document.body}
          className="font-sans text-[15px] leading-relaxed break-words text-foreground"
        />
      ) : (
        !imageUrl && (
          <p className="font-sans text-[15px] text-muted-strong italic">{JOURNAL_TEXTS.noText}</p>
        )
      )}
      {document.gmNotes?.trim() && (
        <section
          aria-label={JOURNAL_TEXTS.gmNotes}
          className="border border-gold-400/30 border-l-4 border-l-gold-400 bg-black/50 px-4 py-3"
        >
          <p className="mb-2 flex items-center gap-2 font-serif text-xs tracking-[0.2em] text-gold-300 uppercase">
            <Icon name="crown" size={14} aria-hidden="true" />
            {JOURNAL_TEXTS.gmNotes}
          </p>
          <RichText
            text={document.gmNotes}
            className="font-sans text-[15px] leading-relaxed break-words text-muted-strong"
          />
        </section>
      )}
    </article>
  );
}
