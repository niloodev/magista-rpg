"use client";

import Image from "next/image";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { Button, Icon } from "@/shared/components/atoms";

import { ImageUsageList } from "../../molecules";
import { ORIGINAL_LINK_CLASSES } from "./ImageDetailsPanel.constants";
import { useImageDetailsPanel } from "./ImageDetailsPanel.hook";
import type { ImageDetailsPanelProps } from "./ImageDetailsPanel.types";

/**
 * Side panel of the library page: the selected image whole (thumbnail at once, full image over it when it
 * loads), its facts, where it is used and its actions, with "Mostrar aos jogadores" first.
 */
export function ImageDetailsPanel(props: ImageDetailsPanelProps) {
  const { image, onShowcase } = props;
  const { usages, facts, fullUrl, previewUrl, thumbUrl, rename, move, remove } =
    useImageDetailsPanel(props);
  return (
    <aside
      aria-label={IMAGE_TEXTS.details}
      className="flex flex-col gap-4 border border-white/10 bg-black/40 p-4 lg:sticky lg:top-4"
    >
      {!image ? (
        <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-center">
          <Icon name="images" size={28} aria-hidden="true" className="text-muted-strong" />
          <p className="font-sans text-[15px] text-muted-strong">{IMAGE_TEXTS.noSelection}</p>
        </div>
      ) : (
        <>
          <div className="magista-checker relative aspect-[4/3] w-full overflow-hidden border border-white/10">
            {thumbUrl && (
              <Image
                src={thumbUrl}
                alt=""
                fill
                sizes="360px"
                unoptimized
                className="object-contain blur-[2px] lite:blur-none"
              />
            )}
            {previewUrl && (
              <Image
                key={previewUrl}
                src={previewUrl}
                alt={image.name}
                fill
                sizes="360px"
                unoptimized
                decoding="async"
                className="object-contain"
              />
            )}
          </div>
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 font-serif text-xl break-words text-gold-200">{image.name}</h2>
            <button
              type="button"
              onClick={rename}
              aria-label={`${IMAGE_TEXTS.rename} ${image.name}`}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center text-muted-strong transition-colors hover:text-foreground"
            >
              <Icon name="pen-line" size={16} aria-hidden="true" />
            </button>
          </div>
          <Button
            variant="primary"
            size="md"
            block
            onClick={() => onShowcase(image)}
            icon={<Icon name="presentation" size={16} />}
          >
            {IMAGE_TEXTS.showcase}
          </Button>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 font-sans text-sm">
            {facts.map((fact) => (
              <div key={fact.label} className="contents">
                <dt className="text-xs font-semibold tracking-wider text-accent-text uppercase">
                  {fact.label}
                </dt>
                <dd className="truncate text-foreground tabular-nums" title={fact.value}>
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
          <ImageUsageList usages={usages} />
          <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
            {fullUrl && (
              <a href={fullUrl} target="_blank" rel="noreferrer" className={ORIGINAL_LINK_CLASSES}>
                <Icon name="external-link" size={14} aria-hidden="true" />
                {IMAGE_TEXTS.openOriginal}
              </a>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={move}
              icon={<Icon name="folder-input" size={14} />}
            >
              {IMAGE_TEXTS.move}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={remove}
              icon={<Icon name="trash-2" size={14} />}
            >
              {IMAGE_TEXTS.remove}
            </Button>
          </div>
        </>
      )}
    </aside>
  );
}
