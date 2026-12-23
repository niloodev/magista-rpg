"use client";

import Image from "next/image";

import { SHOWCASE_TEXTS } from "@/modules/showcase/showcase.constants";
import { Button, Icon } from "@/shared/components/atoms";
import { IconButton } from "@/shared/components/molecules";

import { useShowcasePill } from "./ShowcasePill.hook";

/**
 * GM-only floating bar while an image is shown to the table: its thumbnail and title, "Ver de novo" and
 * "Parar para todos". Centered between the side panels of the page (`useShowcaseBarArea`).
 */
export function ShowcasePill() {
  const { active, title, thumbUrl, pending, error, reopen, stop } = useShowcasePill();
  if (!active) return null;
  return (
    <div className="pointer-events-none fixed right-[var(--magista-showcase-right,0px)] bottom-4 left-[var(--magista-showcase-left,0px)] z-50 px-4">
      <div className="@container flex justify-center">
        <section
          aria-label={`${SHOWCASE_TEXTS.showing}: ${title}`}
          className="pointer-events-auto flex max-w-full items-center gap-3 border border-gold-400/50 bg-void-800/95 py-2 pr-2 pl-2 shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-md lite:backdrop-blur-none"
        >
          <span className="magista-checker relative h-9 w-9 shrink-0 overflow-hidden border border-white/10">
            {thumbUrl && (
              <Image
                src={thumbUrl}
                alt=""
                fill
                sizes="36px"
                unoptimized
                className="object-contain"
              />
            )}
          </span>
          <span className="min-w-0">
            {error ? (
              <span role="alert" className="block max-w-56 font-sans text-xs text-error">
                {error}
              </span>
            ) : (
              <>
                <span className="block font-sans text-xs font-semibold tracking-[0.12em] text-gold-300 uppercase">
                  {SHOWCASE_TEXTS.showing}
                </span>
                <span className="block max-w-56 truncate font-serif text-sm text-foreground">
                  {title}
                </span>
              </>
            )}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0 whitespace-nowrap @max-[35rem]:hidden"
            onClick={reopen}
            icon={<Icon name="eye" size={14} />}
          >
            {SHOWCASE_TEXTS.reopen}
          </Button>
          <IconButton
            icon="eye"
            iconSize={16}
            label={SHOWCASE_TEXTS.reopen}
            onClick={reopen}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center text-muted-strong transition-colors hover:bg-white/5 hover:text-accent-text @min-[35rem]:hidden"
          />
          <Button
            variant="secondary"
            size="sm"
            className="shrink-0 whitespace-nowrap"
            onClick={stop}
            loading={pending}
            icon={<Icon name="x" size={14} />}
          >
            <span>
              {SHOWCASE_TEXTS.stop}
              <span className="@max-md:sr-only">{SHOWCASE_TEXTS.stopScope}</span>
            </span>
          </Button>
        </section>
      </div>
    </div>
  );
}
