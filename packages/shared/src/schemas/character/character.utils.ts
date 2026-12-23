import { ATTRIBUTE_KEYS, SKILL_KEYS } from "../../game/catalog/catalog.constants";
import { CHARACTER_SHEET_VERSION, characterSheetSchema, resourceSchema } from "./character.schemas";
import type { ICharacterImageUrls, ICharacterSheet, ISheetResource } from "./character.types";

/**
 * Builds an empty level 1 sheet with every attribute and skill present.
 */
export function createEmptySheet(): ICharacterSheet {
  return {
    identity: { class: "sem-classe", level: 1, alignment: null, alignmentNote: "" },
    attributes: Object.fromEntries(
      ATTRIBUTE_KEYS.map((key) => [key, { value: null, proficient: false }]),
    ) as ICharacterSheet["attributes"],
    skills: Object.fromEntries(
      SKILL_KEYS.map((key) => [key, { proficient: false }]),
    ) as ICharacterSheet["skills"],
    resources: {
      health: { current: null, max: null },
      sanity: { current: null, max: null },
    },
    combat: { openings: 0, movementBonus: false },
    abilities: [],
    innerRealm: [],
    inventory: { maxWeightGrams: null, items: [] },
    traits: [],
    effects: {},
  };
}

/**
 * Upgrades a stored sheet to the current version. Version 0 was an empty placeholder.
 */
export function migrateSheet(raw: unknown, version: number): ICharacterSheet {
  if (version < 1) return createEmptySheet();
  if (version > CHARACTER_SHEET_VERSION)
    throw new Error(`Versão de ficha desconhecida: ${version}`);
  return characterSheetSchema.parse(raw);
}

/**
 * Reads one resource of a stored sheet's `resources` (any JSON), falling back to an empty one when it is missing
 * or malformed.
 */
export function sheetResourceOf(resources: unknown, key: "health" | "sanity"): ISheetResource {
  if (typeof resources !== "object" || resources === null) return { current: null, max: null };
  const parsed = resourceSchema.safeParse((resources as Record<string, unknown>)[key]);
  return parsed.success ? parsed.data : { current: null, max: null };
}

/**
 * True when an edit raises Vida or Sanidade above the maximum. A value that was already above it (the GM lowered the
 * maximum or went past it on purpose) may stay or go down, so the rest of the sheet can still be saved.
 */
export function raisesAboveMaximum(stored: ICharacterSheet, edited: ICharacterSheet): boolean {
  return (["health", "sanity"] as const).some((key) => {
    const { current, max } = edited.resources[key];
    if (current === null || max === null || current <= max) return false;
    return current > (stored.resources[key].current ?? 0);
  });
}

/**
 * Applies the GM-only fields (class, level and resource maximums) of a newer server sheet onto a local draft. Current
 * values are cut to the maximum, or to the server's own value when that one is already above it.
 */
export function mergeGmOnlyFields(
  local: ICharacterSheet,
  server: ICharacterSheet,
): ICharacterSheet {
  const merged = structuredClone(local);
  merged.identity.class = server.identity.class;
  merged.identity.level = server.identity.level;
  merged.resources.health.max = server.resources.health.max;
  merged.resources.sanity.max = server.resources.sanity.max;
  for (const key of ["health", "sanity"] as const) {
    const resource = merged.resources[key];
    if (resource.max === null || resource.current === null) continue;
    const limit = Math.max(resource.max, server.resources[key].current ?? 0);
    resource.current = Math.min(resource.current, limit);
  }
  return merged;
}

/**
 * URL for a small portrait of a character (feed, rows, tokens): the avatar, else the art, preferring their
 * thumbnails so a full-body artwork is never downloaded just to fill a small circle.
 */
export function characterPortrait(images: ICharacterImageUrls): string | null {
  return images.avatarThumbUrl ?? images.avatarUrl ?? images.artThumbUrl ?? images.artUrl ?? null;
}
