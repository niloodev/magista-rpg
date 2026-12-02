import Link from "next/link";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { Icon, Text } from "@/shared/components/atoms";

import { BACK_LINK_CLASSES, TABLE_PATH } from "./ImageLibraryHeader.constants";
import type { ImageLibraryHeaderProps } from "./ImageLibraryHeader.types";

/**
 * Header of the library page: back to the table, the title and what the library is for.
 */
export function ImageLibraryHeader({ inert = false }: ImageLibraryHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
      <div className="min-w-0 max-w-3xl">
        <Text variant="micro">Mestre da mesa</Text>
        <Text variant="h2" as={inert ? "div" : "h1"}>
          {IMAGE_TEXTS.title}
        </Text>
        <Text variant="body" className="mt-1 text-muted-strong">
          {IMAGE_TEXTS.pageDescription}
        </Text>
      </div>
      {inert ? (
        <span aria-hidden="true" className={`${BACK_LINK_CLASSES} pointer-events-none`}>
          <Icon name="arrow-left" size={12} />
          {IMAGE_TEXTS.backToTable}
        </span>
      ) : (
        <Link href={TABLE_PATH} className={BACK_LINK_CLASSES}>
          <Icon name="arrow-left" size={12} />
          {IMAGE_TEXTS.backToTable}
        </Link>
      )}
    </header>
  );
}
