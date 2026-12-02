import type { CharacterImageKind } from "@magista/shared";

/** Suffix of the library name of an image sent for a sheet ("Talis · avatar"). */
export const CHARACTER_IMAGE_NAMES: Record<CharacterImageKind, string> = {
  avatar: "avatar",
  art: "arte",
  figure: "token isométrico",
};
