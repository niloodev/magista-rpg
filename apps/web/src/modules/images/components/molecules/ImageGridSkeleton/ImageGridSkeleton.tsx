import { Skeleton } from "@/shared/components/atoms";

import {
  IMAGE_GRID_CLASS,
  IMAGE_SKELETON_NAMES,
  IMAGE_SKELETON_TILES,
} from "./ImageGridSkeleton.constants";
import type { ImageGridSkeletonProps } from "./ImageGridSkeleton.types";

/**
 * Loading grid of the library in the frame of the real tiles: folder tabs, then square thumbnails with the
 * name and size lines.
 */
export function ImageGridSkeleton({
  tiles = IMAGE_SKELETON_TILES,
  folders = 0,
}: ImageGridSkeletonProps) {
  return (
    <ul className={IMAGE_GRID_CLASS}>
      {Array.from({ length: folders }, (_, index) => (
        <li key={`folder-${index}`} className="relative flex flex-col pt-2.5">
          <span
            aria-hidden="true"
            className="absolute top-0 left-0 h-3 w-16 bg-teal-600/30 [clip-path:polygon(0_0,78%_0,100%_100%,0_100%)]"
          />
          <span className="flex min-h-24 items-center gap-3 border border-teal-500/20 bg-black/40 px-3">
            <Skeleton shape="block" tone="teal" className="h-6 w-6" />
            <span className="min-w-0 flex-1 font-serif text-[15px]">
              <Skeleton shape="glyphs">{"x".repeat(IMAGE_SKELETON_NAMES[index] ?? 9)}</Skeleton>
            </span>
          </span>
        </li>
      ))}
      {Array.from({ length: tiles }, (_, index) => (
        <li key={index} className="flex flex-col border border-white/10 bg-black/40">
          <span className="block aspect-square w-full border-b border-white/10 bg-void-800">
            <Skeleton shape="block" className="h-full w-full" />
          </span>
          <span className="px-2.5 pt-2 font-serif text-sm">
            <Skeleton shape="glyphs">{"x".repeat(IMAGE_SKELETON_NAMES[index % 12] ?? 9)}</Skeleton>
          </span>
          <span className="px-2.5 pb-2 font-sans text-xs">
            <Skeleton shape="glyphs">0.000 × 0.000 px</Skeleton>
          </span>
        </li>
      ))}
    </ul>
  );
}
