import { describe, expect, it } from "vitest";

import { characterSheetSchema } from "./character.schemas";
import {
  characterPortrait,
  createEmptySheet,
  mergeGmOnlyFields,
  raisesAboveMaximum,
  sheetResourceOf,
} from "./character.utils";

describe("character sheet schema", () => {
  it("accepts the empty sheet", () => {
    expect(characterSheetSchema.safeParse(createEmptySheet()).success).toBe(true);
  });

  it("gives old sheets no preferred animations", () => {
    const old: Record<string, unknown> = { ...createEmptySheet() };
    delete old.effects;
    expect(characterSheetSchema.parse(old).effects).toEqual({});
  });

  it("rejects an unknown class", () => {
    const sheet = createEmptySheet();
    const invalid = { ...sheet, identity: { ...sheet.identity, class: "bardo" } };
    expect(characterSheetSchema.safeParse(invalid).success).toBe(false);
  });
});

describe("resource limits and GM-only merge", () => {
  it("detects edits that raise a current value above the maximum", () => {
    const stored = createEmptySheet();
    const sheet = createEmptySheet();
    sheet.resources.health = { current: 10, max: 10 };
    expect(raisesAboveMaximum(stored, sheet)).toBe(false);
    sheet.resources.health.current = 11;
    expect(raisesAboveMaximum(stored, sheet)).toBe(true);
    sheet.resources.health.max = null;
    expect(raisesAboveMaximum(stored, sheet)).toBe(false);
  });

  it("accepts a value that was already above the maximum, as long as it does not grow", () => {
    const stored = createEmptySheet();
    stored.resources.sanity = { current: 25, max: 20 };
    const sheet = structuredClone(stored);
    expect(raisesAboveMaximum(stored, sheet)).toBe(false);
    sheet.resources.sanity.current = 22;
    expect(raisesAboveMaximum(stored, sheet)).toBe(false);
    sheet.resources.sanity.current = 26;
    expect(raisesAboveMaximum(stored, sheet)).toBe(true);
  });

  it("keeps local edits but takes level and maximums from the server", () => {
    const local = createEmptySheet();
    local.identity.alignmentNote = "local";
    local.resources.health = { current: 30, max: 30 };
    const server = createEmptySheet();
    server.identity.level = 5;
    server.identity.class = "executor";
    server.resources.health = { current: 10, max: 25 };
    const merged = mergeGmOnlyFields(local, server);
    expect(merged.identity).toMatchObject({ class: "executor", level: 5, alignmentNote: "local" });
    expect(merged.resources.health).toEqual({ current: 25, max: 25 });
    expect(local.identity.level).toBe(1);
  });

  it("does not cut a value the server already has above the maximum", () => {
    const server = createEmptySheet();
    server.resources.health = { current: 25, max: 20 };
    const local = structuredClone(server);
    expect(mergeGmOnlyFields(local, server).resources.health.current).toBe(25);
    local.resources.health.current = 30;
    expect(mergeGmOnlyFields(local, server).resources.health.current).toBe(25);
  });
});

describe("characterPortrait", () => {
  it("prefers the avatar, then the art, each by its thumbnail", () => {
    const none = { avatarUrl: null, artUrl: null };
    expect(characterPortrait(none)).toBeNull();
    expect(characterPortrait({ ...none, artUrl: "/art" })).toBe("/art");
    expect(characterPortrait({ ...none, artUrl: "/art", artThumbUrl: "/art-t" })).toBe("/art-t");
    expect(
      characterPortrait({
        avatarUrl: "/av",
        artUrl: "/art",
        avatarThumbUrl: "/av-t",
        artThumbUrl: "/art-t",
      }),
    ).toBe("/av-t");
  });
});

describe("sheetResourceOf", () => {
  it("reads a stored resource and falls back to an empty one", () => {
    expect(sheetResourceOf({ health: { current: 3, max: 9 } }, "health")).toEqual({
      current: 3,
      max: 9,
    });
    expect(sheetResourceOf({ health: { current: 3, max: 9 } }, "sanity")).toEqual({
      current: null,
      max: null,
    });
    expect(sheetResourceOf({ health: { current: "x" } }, "health")).toEqual({
      current: null,
      max: null,
    });
    expect(sheetResourceOf(null, "health")).toEqual({ current: null, max: null });
  });
});
