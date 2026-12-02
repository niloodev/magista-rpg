import { IMAGE_TREE_LABELS } from "@/modules/images/images.constants";
import {
  ActionsSkeleton,
  HandleSkeleton,
  RootRowSkeleton,
} from "@/modules/library/components/molecules";
import { Skeleton } from "@/shared/components/atoms";
import { SkeletonRegion } from "@/shared/components/molecules";

import {
  IMAGE_TREE_SKELETON_LABEL,
  IMAGE_TREE_SKELETON_ROWS,
} from "./ImageLibraryTreeSkeleton.constants";
import type { ImageLibraryTreeSkeletonProps } from "./ImageLibraryTreeSkeleton.types";

/**
 * Loading state of the image tree of the Arena: the real root line and rows in the `ImageRow` frame (handle,
 * square thumbnail, name, size and the menu button), all inert.
 */
export function ImageLibraryTreeSkeleton({ announce = true }: ImageLibraryTreeSkeletonProps) {
  return (
    <SkeletonRegion
      label={IMAGE_TREE_SKELETON_LABEL}
      announce={announce}
      className="flex flex-col gap-3"
    >
      <RootRowSkeleton label={IMAGE_TREE_LABELS.rootIdle} />
      <ul className="space-y-2">
        {IMAGE_TREE_SKELETON_ROWS.map((size) => (
          <li
            key={size}
            className="flex min-h-14 items-center gap-2.5 border border-white/10 bg-gradient-to-r from-void-700/70 to-black/50 p-1.5"
          >
            <HandleSkeleton />
            <span className="flex h-10 w-10 shrink-0 border border-white/10 bg-void-800">
              <Skeleton shape="block" className="h-full w-full" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-serif text-[15px] tracking-wide">
                <Skeleton shape="glyphs">{"x".repeat(size)}</Skeleton>
              </span>
              <span className="block font-sans text-xs">
                <Skeleton shape="glyphs">0.000 × 0.000 px</Skeleton>
              </span>
            </span>
            <ActionsSkeleton />
          </li>
        ))}
      </ul>
    </SkeletonRegion>
  );
}
