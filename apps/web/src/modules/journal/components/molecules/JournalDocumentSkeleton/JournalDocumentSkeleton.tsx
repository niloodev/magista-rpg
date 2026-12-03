import {
  JOURNAL_DOCUMENT_SKELETON_LABEL,
  JOURNAL_DOCUMENT_SKELETON_LINES,
} from "@/modules/journal/journal.constants";
import { Skeleton, skeletonSample } from "@/shared/components/atoms";
import { SkeletonRegion } from "@/shared/components/molecules";

import type { JournalDocumentSkeletonProps } from "./JournalDocumentSkeleton.types";

/**
 * Loading state of a document: the title (in the page), the image frame and lines of text in the reading
 * typography.
 */
export function JournalDocumentSkeleton({
  withTitle = false,
  announce = true,
}: JournalDocumentSkeletonProps) {
  return (
    <SkeletonRegion
      label={JOURNAL_DOCUMENT_SKELETON_LABEL}
      announce={announce}
      className="flex flex-col gap-5"
    >
      {withTitle && (
        <span className="block font-serif text-2xl tracking-wide">
          <Skeleton shape="glyphs">{skeletonSample(22)}</Skeleton>
        </span>
      )}
      <span className="magista-checker relative block aspect-[4/3] w-full border border-white/10">
        <Skeleton shape="block" className="h-full w-full" />
      </span>
      <span className="block font-sans text-[15px] leading-relaxed">
        {JOURNAL_DOCUMENT_SKELETON_LINES.map((length) => (
          <Skeleton key={length} shape="glyphs" className="block">
            {skeletonSample(length)}
          </Skeleton>
        ))}
      </span>
    </SkeletonRegion>
  );
}
