import { z } from "zod";

export const SHOWCASE_TITLE_MAX_LENGTH = 80;

/** Most player accounts one showcase can be shown to (more than that is the whole table). */
export const SHOWCASE_AUDIENCE_MAX = 50;

export const SHOWCASE_AUDIENCES = ["table", "some"] as const;

export const showcaseRequestSchema = z.object({
  assetId: z.uuid(),
  title: z.string().trim().max(SHOWCASE_TITLE_MAX_LENGTH).default(""),
  /** Player accounts that see it; null shows it to the whole table. */
  accountIds: z.array(z.uuid()).min(1).max(SHOWCASE_AUDIENCE_MAX).nullable().default(null),
});

export const showcaseStopSchema = z.object({ id: z.uuid() });

export const showcaseSchema = z.object({
  id: z.string(),
  assetId: z.string(),
  title: z.string(),
  imageUrl: z.string(),
  thumbUrl: z.string().nullable(),
  width: z.number().int(),
  height: z.number().int(),
  audience: z.enum(SHOWCASE_AUDIENCES),
  shownAt: z.string(),
});

export const showcaseClosedSchema = z.object({ id: z.string() });
