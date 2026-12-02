import type { IRollResult, IShowcase } from "@magista/shared";

import {
  SHOWCASE_CARD_AUTHOR,
  SHOWCASE_DEFAULT_TITLE,
  SHOWCASE_SUBTITLES,
} from "./showcase.constants";

/**
 * Feed card of a showcase: the image and its title, by the GM, without dice rows.
 */
export function showcaseCard(showcase: IShowcase): IRollResult {
  return {
    id: showcase.id,
    kind: "showcase",
    characterId: null,
    characterName: SHOWCASE_CARD_AUTHOR,
    portraitUrl: null,
    rolledByGm: true,
    title: showcase.title || SHOWCASE_DEFAULT_TITLE,
    subtitle: SHOWCASE_SUBTITLES[showcase.audience],
    rows: [],
    notes: [],
    createdAt: showcase.shownAt,
    image: {
      showcaseId: showcase.id,
      url: showcase.imageUrl,
      thumbUrl: showcase.thumbUrl,
      width: showcase.width,
      height: showcase.height,
    },
    ...(showcase.audience === "some" ? { restricted: true } : {}),
  };
}
