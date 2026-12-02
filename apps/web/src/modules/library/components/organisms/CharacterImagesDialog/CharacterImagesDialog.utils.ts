import type { CharacterImageKind } from "@magista/shared";

import type { IImageDraft, ImageChange } from "./CharacterImagesDialog.types";

/**
 * What saving a draft has to do: link the library image, remove the saved image, or nothing.
 */
export function imageChangeOf(
  kind: CharacterImageKind,
  draft: IImageDraft,
  savedUrl: string | null,
): ImageChange | null {
  if (draft.picked) return { kind, action: "asset", assetId: draft.picked.id };
  if (draft.removed && savedUrl) return { kind, action: "remove" };
  return null;
}
