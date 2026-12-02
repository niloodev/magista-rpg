"use client";

import Image from "next/image";

import { SHOWCASE_TEXTS } from "@/modules/showcase/showcase.constants";
import { Button, Icon } from "@/shared/components/atoms";

import { useShowcasePill } from "./ShowcasePill.hook";

/**
 * GM-only floating bar while an image is shown to the table: its thumbnail and title, "Ver de novo" and
 * "Parar para todos".
 */
export function ShowcasePill() {
  const { active, title, thumbUrl, pending, error, reopen, stop } = useShowcasePill();
  if (!active) return null;
  return (
    <section
      aria-label={`${SHOWCASE_TEXTS.showing}: ${title}`}
      className="fixed bottom-4 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 border border-gold-400/50 bg-void-800/95 py-2 pr-2 pl-2 shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-md lite:backdrop-blur-none"
    >
      <span className="magista-checker relative h-9 w-9 shrink-0 overflow-hidden border border-white/10">
        {thumbUrl && (
          <Image src={thumbUrl} alt="" fill sizes="36px" unoptimized className="object-contain" />
        )}
      </span>
      <span className="min-w-0">
        <span className="block font-sans text-xs font-semibold tracking-[0.12em] text-gold-300 uppercase">
          {SHOWCASE_TEXTS.showing}
        </span>
        <span className="block max-w-56 truncate font-serif text-sm text-foreground">{title}</span>
        {error && (
          <span role="alert" className="block font-sans text-xs text-error">
            {error}
          </span>
        )}
      </span>
      <Button variant="ghost" size="sm" onClick={reopen} icon={<Icon name="eye" size={14} />}>
        <span className="max-sm:sr-only">{SHOWCASE_TEXTS.reopen}</span>
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={stop}
        loading={pending}
        icon={<Icon name="x" size={14} />}
      >
        {SHOWCASE_TEXTS.stop}
      </Button>
    </section>
  );
}
