import type { z } from "zod";

import type { IRollOutcome } from "../dice/dice.types";
import type { BLOCK_KEYS, OPENING_ACTIONS } from "./rolls.constants";
import type {
  levelUpInputSchema,
  pingEntrySchema,
  pingRequestSchema,
  rollKindSchema,
  rollRequestSchema,
} from "./rolls.schemas";

export type BlockKey = (typeof BLOCK_KEYS)[number];

export type IOpeningAction = (typeof OPENING_ACTIONS)[number];

export type IRollKind = z.infer<typeof rollKindSchema>;

export type IRollRequest = z.infer<typeof rollRequestSchema>;

export type ILevelUpInput = z.infer<typeof levelUpInputSchema>;

export type IPingEntry = z.infer<typeof pingEntrySchema>;

export type IPingRequest = z.infer<typeof pingRequestSchema>;

export type RollRowRole = "attack" | "damage";

export interface IRollSpecRow {
  label: string;
  expression: string;
  role?: RollRowRole;
}

export interface IRollSpec {
  title: string;
  subtitle: string;
  rows: IRollSpecRow[];
  notes: string[];
}

export interface IRollResultRow {
  label: string;
  outcome: IRollOutcome;
  maximized?: boolean;
}

export interface IRolledSpec {
  rows: IRollResultRow[];
  notes: string[];
}

export type RollResultKind =
  IRollKind["kind"] | "levelUp" | IPingEntry["kind"] | "showcase" | "journal";

/** Image of a showcase card in the feed (opens the viewer again). */
export interface IRollImage {
  showcaseId: string;
  url: string;
  thumbUrl: string | null;
  width: number;
  height: number;
}

/** Journal document of a reveal card in the feed (opens it again). */
export interface IRollDocument {
  documentId: string;
  thumbUrl: string | null;
}

/** A roll announced before its result is revealed (the table sees who is rolling what, not the dice yet). */
export interface IRollPending {
  id: string;
  kind: RollResultKind;
  characterId: string | null;
  characterName: string;
  portraitUrl: string | null;
  rolledByGm: boolean;
  title: string;
  subtitle: string;
  revealAt: string;
}

export interface IRollResult {
  id: string;
  kind: RollResultKind;
  /** Sheet that rolled; null on showcase cards (an image shown by the GM). */
  characterId: string | null;
  characterName: string;
  portraitUrl: string | null;
  rolledByGm: boolean;
  title: string;
  subtitle: string;
  rows: IRollResultRow[];
  notes: string[];
  createdAt: string;
  /** Arena token an initiative was rolled for (from its menu); absent: every token of the sheet. */
  tokenId?: string;
  /** Image shown by the GM (showcase cards). */
  image?: IRollImage;
  /** Journal document revealed by the GM (journal cards). */
  document?: IRollDocument;
  /** Shown only to some players (and the GM); absent: the whole table. */
  restricted?: boolean;
}
