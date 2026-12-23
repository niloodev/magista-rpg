import type { IFeedRowShape, IFeedShape } from "@/modules/table/table.types";

const SAMPLE_ROW: IFeedRowShape = { label: 16, chips: 1, modifier: 3, natural: 0 };

export const FEED_LOADING_LABEL = "Carregando rolagens...";

export const DEFAULT_FEED_SHAPE: IFeedShape = {
  count: 3,
  cards: [
    {
      name: 10,
      title: 16,
      subtitle: 3,
      byGm: false,
      critical: false,
      levelUp: false,
      image: false,
      document: false,
      rows: [SAMPLE_ROW],
      short: [6],
      long: [],
    },
    {
      name: 10,
      title: 16,
      subtitle: 3,
      byGm: false,
      critical: false,
      levelUp: false,
      image: false,
      document: false,
      rows: [SAMPLE_ROW, SAMPLE_ROW],
      short: [],
      long: [],
    },
    {
      name: 10,
      title: 16,
      subtitle: 3,
      byGm: false,
      critical: false,
      levelUp: false,
      image: false,
      document: false,
      rows: [SAMPLE_ROW],
      short: [6],
      long: [],
    },
  ],
};

export const FEED_EMPTY_HINT =
  "Toque ou clique em um atributo, perícia, bloqueio ou habilidade para rolar, ou mostre um traço ou item na mesa.";

export const FEED_TITLE = "Rolagens da mesa";

/** Wait before remembering the feed shape, so a burst of rolls writes the hints cookie once. */
export const FEED_HINT_DELAY_MS = 1500;
