import { describe, expect, it, vi } from "vitest";

import { WORLD_TEXTS } from "@/modules/arena/arena.constants";

import {
  changeMenuOf,
  effectPickerOf,
  fillConfirmOf,
  selectionSlotOf,
  showcaseAreaOf,
  tokenSettingsOf,
} from "./ArenaPage.utils";

type TokenStatus = Parameters<typeof changeMenuOf>[0];

const status = (patch: object) =>
  ({
    changeMenu: null,
    effectPickerOpen: false,
    settings: null,
    changePreference: { kind: "damage", resource: "health", effect: "auto" },
    ...patch,
  }) as unknown as TokenStatus;

const changeMenu = { target: { ids: ["t"] }, targetImages: [], anchor: { x: 1, y: 2 } };

describe("ArenaPage.utils", () => {
  it("raises the bottom bar above the token tray and the showcase bar", () => {
    const free = selectionSlotOf({ tray: false, showcase: false });
    const raised = selectionSlotOf({ tray: true, showcase: false });
    expect(free).toContain("bottom-4");
    expect(raised).not.toContain("bottom-4");
    expect(selectionSlotOf({ tray: false, showcase: true })).toBe(raised);
  });

  it("keeps the showcase bar between the panels and clear of the zoom column", () => {
    expect(showcaseAreaOf({ left: 340, right: 360 })).toEqual({ left: 340, right: 420 });
  });

  it("has nothing to show while everything is closed", () => {
    expect(changeMenuOf(status({}))).toBeNull();
    expect(effectPickerOf(status({}))).toBeNull();
    expect(tokenSettingsOf(status({}), vi.fn())).toBeNull();
    expect(fillConfirmOf(null)).toBeNull();
  });

  it("suspends the change menu while the effect picker is open over it", () => {
    expect(changeMenuOf(status({ changeMenu }))).toMatchObject({ ...changeMenu, suspended: false });
    expect(effectPickerOf(status({ changeMenu }))).toBeNull();
    const picking = status({ changeMenu, effectPickerOpen: true });
    expect(changeMenuOf(picking)?.suspended).toBe(true);
    expect(effectPickerOf(picking)).toMatchObject({ kind: "damage", value: "auto" });
  });

  it("opens the sheet of the token from its settings", () => {
    const openSheet = vi.fn();
    const settings = { id: "t" };
    expect(tokenSettingsOf(status({ settings }), openSheet)).toMatchObject({
      target: settings,
      onOpenSheet: openSheet,
    });
  });

  it("asks for each way of filling the fog with its own words", () => {
    expect(fillConfirmOf("hide")).toMatchObject({
      title: WORLD_TEXTS.confirmHideTitle,
      confirmLabel: WORLD_TEXTS.hideAll,
    });
    expect(fillConfirmOf("reveal")).toMatchObject({
      title: WORLD_TEXTS.confirmRevealTitle,
      confirmLabel: WORLD_TEXTS.revealAll,
    });
  });
});
