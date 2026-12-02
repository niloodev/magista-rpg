import type { z } from "zod";

import type {
  showcaseClosedSchema,
  showcaseRequestSchema,
  showcaseSchema,
  showcaseStopSchema,
} from "./showcase.schemas";

/** An image the GM shows to the table (or to some players) in a full screen viewer. */
export type IShowcase = z.infer<typeof showcaseSchema>;

export type IShowcaseRequest = z.input<typeof showcaseRequestSchema>;

export type IShowcaseStop = z.infer<typeof showcaseStopSchema>;

export type IShowcaseClosed = z.infer<typeof showcaseClosedSchema>;
