import Image from "next/image";
import { memo } from "react";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { formatDimensions } from "@/modules/images/images.utils";
import { Icon } from "@/shared/components/atoms";
import { ACTION_MENU_AREA, ActionMenu } from "@/shared/components/molecules";

import { useImageTile } from "./ImageTile.hook";
import type { ImageTileProps } from "./ImageTile.types";

/**
 * An image of the library grid: the thumbnail whole over the checkerboard (transparency shows), the name, the
 * size or why it cannot be used, a teal "Em uso" seal and the actions menu. Selected, the frame turns gold.
 */
export const ImageTile = memo(function ImageTile({
  image,
  thumbUrl,
  selected,
  disabledReason = null,
  onSelect,
  onActivate,
  menuFor,
}: ImageTileProps) {
  const disabled = disabledReason !== null;
  const { detailId, menu } = useImageTile(image, menuFor);
  return (
    <div
      {...ACTION_MENU_AREA}
      className={`group relative flex flex-col border transition-[border-color,box-shadow,opacity] duration-200 focus-within:z-20 hover:z-10 ${selected ? "border-gold-400/80 bg-[linear-gradient(180deg,rgba(120,72,6,0.25),rgba(0,0,0,0.55))] shadow-[0_0_18px_rgba(212,160,23,0.18)] lite:shadow-none" : "border-white/10 bg-black/40 not-has-disabled:hover:border-primary/50"} ${disabled ? "opacity-55" : ""}`}
    >
      <button
        type="button"
        disabled={disabled}
        aria-pressed={selected}
        aria-label={image.name}
        aria-describedby={detailId}
        title={disabledReason ?? image.name}
        onClick={(event) => onSelect(image, event)}
        onDoubleClick={() => onActivate?.(image)}
        className="flex cursor-pointer flex-col text-left disabled:cursor-default"
      >
        <span className="magista-checker relative block aspect-square w-full overflow-hidden border-b border-white/10">
          {thumbUrl ? (
            <Image
              src={thumbUrl}
              alt=""
              fill
              sizes="(min-width: 1024px) 180px, 45vw"
              unoptimized
              loading="lazy"
              decoding="async"
              draggable={false}
              className="object-contain"
            />
          ) : (
            <span className="flex h-full items-center justify-center">
              <Icon name="image" size={28} aria-hidden="true" className="text-muted-strong" />
            </span>
          )}
        </span>
        <span
          className={`truncate px-2.5 pt-2 font-serif text-sm tracking-wide ${selected ? "text-gold-200" : "text-foreground"}`}
        >
          {image.name}
        </span>
        <span
          id={detailId}
          className={`truncate px-2.5 pb-2 font-sans text-xs tabular-nums ${disabled ? "text-gold-300" : "text-muted-strong"}`}
        >
          {disabledReason ?? formatDimensions(image.width, image.height)}
          {image.usageCount > 0 && <span className="sr-only">, {IMAGE_TEXTS.inUse}</span>}
        </span>
      </button>
      {image.usageCount > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 left-1.5 inline-flex items-center gap-1.5 border border-teal-400/40 bg-black/75 px-1.5 py-0.5 font-sans text-xs font-semibold tracking-wider text-teal-300 uppercase"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-teal-400" aria-hidden="true" />
          {IMAGE_TEXTS.inUse}
        </span>
      )}
      {menu && menu.length > 0 && (
        <div className="absolute top-1 right-1">
          <ActionMenu label={IMAGE_TEXTS.imageActions(image.name)} items={menu} />
        </div>
      )}
    </div>
  );
});
