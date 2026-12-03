export const MENU_ITEM_SELECTOR = "[role='menuitem']";

export const MENU_MIN_WIDTH_PX = 208;

export const VIEWPORT_GUTTER_PX = 16;

/** Attribute that marks the row (or card) whose right click opens its action menu. */
export const ACTION_MENU_AREA_ATTRIBUTE = "data-action-menu-area";

export const ACTION_MENU_AREA_SELECTOR = `[${ACTION_MENU_AREA_ATTRIBUTE}]`;

/** Spread on the root of a row or card that holds an `ActionMenu`: a right click there opens the menu. */
export const ACTION_MENU_AREA = { [ACTION_MENU_AREA_ATTRIBUTE]: "" } as const;

/** Space between the button and the menu (`mt-1`/`mb-1`). */
export const MENU_GAP_PX = 4;

/** Overflow values that clip (or scroll) a menu drawn inside an element. */
export const CLIPPING_OVERFLOWS = ["auto", "scroll", "hidden", "clip"] as const;
