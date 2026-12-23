/** The table: where everyone lands after signing in and goes back to. */
export const TABLE_ROUTE = "/mesa";

export const ARENA_PATH = "/arena";

export const IMAGE_LIBRARY_ROUTE = `${TABLE_ROUTE}/imagens`;

export const JOURNAL_ROUTE = `${TABLE_ROUTE}/jornal`;

export const SHEET_ROUTE_PREFIX = "/ficha/";

/** Pages opened in their own window, without the frame of the app: what opens for the whole table stays in the main tab. */
export const POPOUT_ROUTE_PREFIX = "/janela/";

export const SHEET_WINDOW_ROUTE_PREFIX = `${POPOUT_ROUTE_PREFIX}ficha/`;
