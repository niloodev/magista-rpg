import type { ImageDeleteDialogProps } from "./ImageDeleteDialog.types";

/**
 * Whether the image is in use (from the places loaded, or its use count while they load) and whether it can be
 * deleted now.
 */
export function useImageDeleteDialog({
  image,
  usages,
}: Pick<ImageDeleteDialogProps, "image" | "usages">) {
  const inUse = usages.status === "ready" ? usages.usages.length > 0 : image.usageCount > 0;
  return { inUse, canDelete: !inUse && usages.status === "ready" };
}
