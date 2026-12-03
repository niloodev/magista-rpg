import { describe, expect, it } from "vitest";

import { journalRevealSchema, setJournalAccessInputSchema } from "./journal.schemas";
import { canSeeJournalDocument, visibleJournalFolders } from "./journal.utils";

const folder = (id: string, parentId: string | null = null) => ({
  id,
  name: id,
  parentId,
  position: 0,
});

describe("visibleJournalFolders", () => {
  it("keeps only folders that hold a visible document, with their parents", () => {
    const folders = [folder("a"), folder("b", "a"), folder("c"), folder("d", "c")];
    const kept = visibleJournalFolders(folders, [{ folderId: "b" }, { folderId: null }]);
    expect(kept.map((entry) => entry.id)).toEqual(["a", "b"]);
  });

  it("hides every folder when nothing is visible", () => {
    expect(visibleJournalFolders([folder("a")], [])).toEqual([]);
  });
});

describe("canSeeJournalDocument", () => {
  it("lets everyone see a shared document and only listed accounts otherwise", () => {
    expect(canSeeJournalDocument({ sharedWithAll: true, accountIds: [] }, "x")).toBe(true);
    expect(canSeeJournalDocument({ sharedWithAll: false, accountIds: ["x"] }, "x")).toBe(true);
    expect(canSeeJournalDocument({ sharedWithAll: false, accountIds: ["y"] }, "x")).toBe(false);
  });
});

describe("journal schemas", () => {
  const id = "8f8a3a51-27f4-4c39-a3a3-2a3c2f0f4b11";

  it("reveals to the whole table by default and refuses an empty list", () => {
    expect(journalRevealSchema.parse({ documentId: id }).accountIds).toBeNull();
    expect(journalRevealSchema.safeParse({ documentId: id, accountIds: [] }).success).toBe(false);
  });

  it("accepts an access list with no accounts (only the GM sees it)", () => {
    expect(setJournalAccessInputSchema.safeParse({ all: false, accountIds: [] }).success).toBe(
      true,
    );
    expect(setJournalAccessInputSchema.safeParse({ all: false, accountIds: ["x"] }).success).toBe(
      false,
    );
  });
});
