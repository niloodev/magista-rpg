import {
  IMAGE_TEXTS,
  IMAGE_USAGE_ICONS,
  IMAGE_USAGE_SKELETON_ROWS,
} from "@/modules/images/images.constants";
import { Icon, Skeleton } from "@/shared/components/atoms";
import { SkeletonRegion } from "@/shared/components/molecules";

import type { ImageUsageListProps } from "./ImageUsageList.types";

/**
 * The sheets, scenes and tokens that use an image, under "Usada em" (placeholder lines while they load).
 */
export function ImageUsageList({ usages }: ImageUsageListProps) {
  if (usages.status === "idle" || (usages.status === "ready" && usages.usages.length === 0))
    return null;
  return (
    <div>
      <h3 className="mb-2 font-sans text-xs font-semibold tracking-wider text-accent-text uppercase">
        {IMAGE_TEXTS.usagesTitle}
      </h3>
      {usages.status === "loading" && (
        <SkeletonRegion label={IMAGE_TEXTS.usagesLoading} className="grid gap-1.5">
          {IMAGE_USAGE_SKELETON_ROWS.map((size) => (
            <span key={size} className="flex min-h-9 items-center gap-2.5 bg-black/30 px-3">
              <Skeleton shape="block" className="h-3.5 w-3.5" />
              <span className="font-sans text-sm">
                <Skeleton shape="glyphs">{"x".repeat(size)}</Skeleton>
              </span>
            </span>
          ))}
        </SkeletonRegion>
      )}
      {usages.status === "error" && (
        <p role="alert" className="font-sans text-sm text-error">
          {usages.error}
        </p>
      )}
      {usages.status === "ready" && (
        <ul className="grid max-h-56 gap-1.5 overflow-y-auto">
          {usages.usages.map((usage, index) => (
            <li
              key={`${usage.kind}-${usage.label}-${index}`}
              className="flex min-h-9 items-center gap-2.5 bg-black/30 px-3 font-sans text-sm text-foreground"
            >
              <Icon
                name={IMAGE_USAGE_ICONS[usage.kind]}
                size={14}
                aria-hidden="true"
                className="shrink-0 text-teal-300"
              />
              {usage.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
