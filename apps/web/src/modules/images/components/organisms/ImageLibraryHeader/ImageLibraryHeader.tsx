import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { Text } from "@/shared/components/atoms";
import { TableBackLink } from "@/shared/components/molecules";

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
      <TableBackLink inert={inert} />
    </header>
  );
}
