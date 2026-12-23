"use client";

import { SHEET_ART_HINT_KEY, SHEET_TAGS_HINT_KEY } from "@/modules/sheet/sheet.constants";
import { useSkeletonHint } from "@/modules/shell/providers";

import type { SheetSkeletonProps } from "./SheetSkeleton.types";

/**
 * What the header of the sheet will have: full art (the "Ver arte completa" button; yes by default, the common
 * case for imported characters) and special tags (no by default). What is not known comes from the last sheet
 * opened on this device.
 */
export function useSheetSkeleton({ art, tagged }: Pick<SheetSkeletonProps, "art" | "tagged">) {
  const artHint = useSkeletonHint(SHEET_ART_HINT_KEY) !== 0;
  const tagsHint = useSkeletonHint(SHEET_TAGS_HINT_KEY) === 1;
  return { art: art ?? artHint, tagged: tagged ?? tagsHint };
}
