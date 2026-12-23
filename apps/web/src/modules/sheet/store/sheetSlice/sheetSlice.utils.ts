import { mergeGmOnlyFields, type ICharacter, type ICharacterSheet } from "@magista/shared";

import type { ISheetEntry, SheetState } from "./sheetSlice.types";

/**
 * Applies a change to one open sheet, leaving the state untouched when that sheet is not open (an answer for a
 * sheet that was never requested, or a character loaded under another id).
 */
export function updateEntry(
  state: SheetState,
  characterId: string,
  change: (entry: ISheetEntry) => ISheetEntry | null,
): SheetState | Partial<SheetState> {
  const entry = state.sheets[characterId];
  if (!entry) return state;
  const next = change(entry);
  return next ? { sheets: { ...state.sheets, [characterId]: next } } : state;
}

/**
 * Takes the current health and sanity of the server when the draft did not touch them since the last server
 * version (damage or healing applied from the Arena), keeping the local edit otherwise.
 */
export function mergeRemoteResources(
  local: ICharacterSheet,
  remote: ICharacterSheet["resources"],
  base: ICharacterSheet["resources"] | null,
): ICharacterSheet {
  if (!base) return local;
  let merged = local;
  for (const key of ["health", "sanity"] as const) {
    const current = remote[key].current;
    if (
      local.resources[key].current !== base[key].current ||
      local.resources[key].current === current
    )
      continue;
    if (merged === local) merged = structuredClone(local);
    merged.resources[key].current = current;
  }
  return merged;
}

/**
 * A server version of an open sheet: ignored when older than the one already here (a late answer), taken whole
 * when nothing is pending, otherwise only the GM-only fields, tags and base version are merged into the local
 * draft (the GM keeps the whole draft), plus the current health and sanity the draft did not touch.
 */
export function withRemoteCharacter(
  entry: ISheetEntry,
  character: ICharacter,
  viewerIsGm: boolean,
): ISheetEntry {
  const current = entry.character;
  if (current && character.updatedAt < current.updatedAt) return entry;
  const baseResources = character.sheet.resources;
  if (!current || entry.revision === entry.savedRevision)
    return { ...entry, status: "ready", error: null, character, baseResources };
  const sheet = viewerIsGm ? current.sheet : mergeGmOnlyFields(current.sheet, character.sheet);
  return {
    ...entry,
    status: "ready",
    error: null,
    baseResources,
    character: {
      ...current,
      sheet: mergeRemoteResources(sheet, character.sheet.resources, entry.baseResources),
      features: character.features,
      updatedAt: character.updatedAt,
    },
  };
}

/**
 * A save the server confirmed. When a newer version from someone else got here first, that version stays, and the
 * health and sanity it brought replace the ones just saved (its author changed them after this save), unless they were
 * edited again meanwhile.
 */
export function withSavedRevision(
  entry: ISheetEntry,
  character: ICharacter,
  revision: number,
  updatedAt: string,
): ISheetEntry {
  const saved: ISheetEntry = {
    ...entry,
    savedRevision: revision,
    saveStatus: revision === entry.revision ? "saved" : "pending",
    saveError: null,
    savingResources: null,
  };
  if (character.updatedAt <= updatedAt || !entry.baseResources)
    return {
      ...saved,
      character: { ...character, updatedAt },
      baseResources: entry.savingResources ?? entry.baseResources,
    };
  const sheet = mergeRemoteResources(character.sheet, entry.baseResources, entry.savingResources);
  return { ...saved, character: { ...character, sheet } };
}

const namesCache = new WeakMap<Record<string, ISheetEntry>, Record<string, string | null>>();

/**
 * Names of the loaded sheets by character id (a stable selector input for `useShallow`). Computed once per
 * `sheets` object, so selectors running on every store change (token moves, pings) cost nothing.
 */
export function sheetNames(sheets: Record<string, ISheetEntry>): Record<string, string | null> {
  const cached = namesCache.get(sheets);
  if (cached) return cached;
  const names = Object.fromEntries(
    Object.entries(sheets).map(([id, entry]) => [id, entry.character?.name ?? null]),
  );
  namesCache.set(sheets, names);
  return names;
}

/**
 * True when an open sheet has edits that are not saved yet (pending, saving or failed), so reopening it must
 * keep the draft instead of starting over.
 */
export function hasUnsavedWork(entry: ISheetEntry | undefined): boolean {
  if (!entry?.character) return false;
  return (
    entry.revision !== entry.savedRevision ||
    entry.saveStatus === "saving" ||
    entry.saveStatus === "error"
  );
}

/** Ids of the sheets of this tab with edits the server does not have yet, whether they are still open or not. */
export function unsavedSheetIds(sheets: Record<string, ISheetEntry>): string[] {
  return Object.keys(sheets).filter((id) => hasUnsavedWork(sheets[id]));
}
