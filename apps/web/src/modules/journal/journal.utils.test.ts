import type { IJournalSummary } from "@magista/shared";
import { describe, expect, it, vi } from "vitest";

import {
  defaultJournalWindowRect,
  freeSlot,
  keepWindows,
  journalAudienceLabel,
  journalDocumentMenu,
  journalTopRows,
  parseJournalFolders,
  parseJournalRowsHint,
  parseJournalWindowRect,
  stackWindow,
} from "./journal.utils";

const summary = (overrides: Partial<IJournalSummary> = {}): IJournalSummary => ({
  id: "d1",
  name: "Carta",
  folderId: null,
  position: 0,
  thumbUrl: null,
  sharedWithAll: false,
  accountIds: [],
  ...overrides,
});

describe("journal utils", () => {
  it("describes who sees a document", () => {
    expect(journalAudienceLabel(summary({ sharedWithAll: true }))).toBe("Todos");
    expect(journalAudienceLabel(summary({ accountIds: ["a", "b"] }))).toBe("2 jogadores");
    expect(journalAudienceLabel(summary())).toBe("Só você");
  });

  it("opens the reveal dialog from the document menu", () => {
    const dialog = vi.fn();
    const menu = journalDocumentMenu(summary(), { open: vi.fn(), dialog });
    menu.find((item) => item.label === "Revelar")?.onSelect();
    expect(dialog).toHaveBeenCalledWith({ type: "reveal", document: summary() });
  });

  it("reads saved folders and ignores garbage", () => {
    expect(parseJournalFolders('["a", 2, "b"]')).toEqual(["a", "b"]);
    expect(parseJournalFolders("{")).toEqual([]);
    expect(parseJournalFolders(null)).toEqual([]);
  });

  it("counts the first level of the tree", () => {
    expect(
      journalTopRows({
        folders: [
          { id: "f", name: "f", parentId: null, position: 0 },
          { id: "g", name: "g", parentId: "f", position: 0 },
        ],
        documents: [summary(), summary({ id: "d2", folderId: "f" })],
      }),
    ).toBe(2);
  });

  it("stacks windows with the newest on top and a limit", () => {
    expect(stackWindow(["a", "b"], "a", 4)).toEqual(["b", "a"]);
    expect(stackWindow(["a", "b"], "c", 2)).toEqual(["b", "c"]);
  });

  it("reads the rows hint and refuses anything else", () => {
    expect(parseJournalRowsHint(4)).toBe(4);
    expect(parseJournalRowsHint(99)).toBeNull();
    expect(parseJournalRowsHint("3")).toBeNull();
  });

  it("places windows between the panels and reads saved rects", () => {
    const rect = defaultJournalWindowRect(
      0,
      { left: 340, right: 360 },
      { width: 1440, height: 900 },
    );
    expect(rect.x).toBe(364);
    expect(rect.width).toBe(520);
    expect(parseJournalWindowRect('{"x":1,"y":2,"width":3,"height":4}')).toEqual({
      x: 1,
      y: 2,
      width: 3,
      height: 4,
    });
    expect(parseJournalWindowRect('{"x":"1"}')).toBeNull();
  });

  it("keeps window places and gives a new window the first free one", () => {
    const windows = ["a", "b"];
    const slots = { a: 0, b: 1 };
    expect(keepWindows(windows, slots, new Set(["a", "b"]))).toEqual({
      windows,
      windowSlots: slots,
    });
    expect(keepWindows(windows, slots, new Set(["b"]))).toEqual({
      windows: ["b"],
      windowSlots: { b: 1 },
    });
    expect(freeSlot({ b: 1 })).toBe(0);
    expect(freeSlot({ a: 0, b: 1 })).toBe(2);
  });
});
