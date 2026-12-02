/** Postgres unique violation (Prisma code). */
export const UNIQUE_VIOLATION = "P2002";

/** Lock key that serializes the order writes of the image library (uploads land at the top of a folder). */
export const IMAGE_ORDER_LOCK = 7_340_201;

/** Most places listed when an image in use cannot be deleted. */
export const IMAGE_USAGES_LIMIT = 50;

/**
 * Seconds an image stays undeletable after something linked it (a sheet, scene or token being pointed to it
 * while the GM deletes it in the library would otherwise be left with a missing file).
 */
export const LINK_GRACE_SECONDS = 15;
