import type { CharacterImageKind, ControllerResult, ICharacterImages } from "@magista/shared";

import { apiRequest } from "@/core/services/http";

/**
 * Points the AVATAR, ART or isometric FIGURE of a character to an image of the library (GM only).
 */
export function setCharacterImageFromAsset(
  characterId: string,
  kind: CharacterImageKind,
  assetId: string,
): Promise<ControllerResult<{ images: ICharacterImages }>> {
  return apiRequest<{ images: ICharacterImages }>(
    `/characters/${characterId}/images/${kind}/asset`,
    { method: "PUT", body: { assetId } },
  );
}
