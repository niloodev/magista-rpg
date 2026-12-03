import Image from "next/image";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { DropIndicator } from "@/modules/library/components/molecules";
import { Icon } from "@/shared/components/atoms";
import { ACTION_MENU_AREA } from "@/shared/components/molecules";

import type { ImageRowProps } from "./ImageRow.types";

/**
 * An image in the library tree (the Arena tab): square thumbnail over the checkerboard, name and size, the teal
 * "Em uso" mark and the actions. Same frame as the scene rows.
 */
export function ImageRow({
  name,
  detail,
  thumbUrl,
  inUse,
  onOpen,
  openLabel,
  actions,
  handle,
  dropPosition = null,
  dimmed = false,
  heading = true,
}: ImageRowProps) {
  const Title = heading ? "h3" : "div";
  return (
    <div
      {...ACTION_MENU_AREA}
      className={`group relative flex min-h-14 items-center gap-2.5 border border-white/10 bg-gradient-to-r from-void-700/70 to-black/50 py-1.5 pr-1.5 pl-1.5 transition-[border-color,opacity] duration-200 focus-within:z-20 focus-within:border-primary/60 hover:border-primary/50 ${dimmed ? "opacity-40" : ""}`}
    >
      {dropPosition && dropPosition !== "inside" && <DropIndicator position={dropPosition} />}
      {handle}
      <span className="magista-checker relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-white/10">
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
            className="object-contain"
          />
        ) : (
          <Icon name="image" size={18} aria-hidden="true" className="text-muted-strong" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <Title className="truncate font-serif text-[15px] tracking-wide text-foreground">
          <button
            type="button"
            onClick={onOpen}
            aria-label={openLabel}
            title={name}
            className="block max-w-full cursor-pointer truncate text-left after:absolute after:inset-0 after:z-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ruby-400 focus-visible:after:outline-solid"
          >
            {name}
          </button>
        </Title>
        <p className="flex items-center gap-2 font-sans text-xs text-muted-strong tabular-nums">
          {inUse && (
            <span className="inline-flex items-center gap-1.5 font-semibold tracking-wider text-teal-300 uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-400" aria-hidden="true" />
              {IMAGE_TEXTS.inUse}
            </span>
          )}
          <span className="truncate">{detail}</span>
        </p>
      </div>
      <div className="relative z-10 flex items-center">{actions}</div>
    </div>
  );
}
