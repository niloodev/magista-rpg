import type { IJournalSummary } from "@magista/shared";
import { describe, expect, it } from "vitest";

import { createAppStore } from "@/modules/shell/store/appSlice/appSlice";

const doc = (id: string, folderId: string | null = null): IJournalSummary => ({
  id,
  name: id,
  folderId,
  position: 0,
  thumbUrl: null,
});

describe("journal slice", () => {
  it("loads the library and keeps the loaded tree while reloading", () => {
    const store = createAppStore();
    const first = store.getState().startJournalLoad();
    expect(store.getState().journal.library.status).toBe("loading");
    store.getState().finishJournalLoad(first, { folders: [], documents: [doc("a")] });
    const loaded = store.getState().journal.library.documents;
    const second = store.getState().startJournalLoad();
    expect(store.getState().journal.library.status).toBe("ready");
    store.getState().finishJournalLoad(second, { folders: [], documents: [doc("a")] });
    expect(store.getState().journal.library.documents).toBe(loaded);
  });

  it("closes the windows of documents that are gone", () => {
    const store = createAppStore();
    store.getState().openJournalWindow("a");
    store.getState().openJournalWindow("b");
    store.getState().openJournalWindow("a");
    expect(store.getState().journal.windowSlots).toEqual({ a: 0, b: 1 });
    store.getState().finishJournalLoad(store.getState().startJournalLoad(), {
      folders: [],
      documents: [doc("b")],
    });
    expect(store.getState().journal.windows).toEqual(["b"]);
    expect(store.getState().journal.windowSlots).toEqual({ b: 1 });
  });

  it("moves a document and restores the tree", () => {
    const store = createAppStore();
    store.getState().finishJournalLoad(store.getState().startJournalLoad(), {
      folders: [{ id: "f", name: "f", parentId: null, position: 0 }],
      documents: [doc("a")],
    });
    const before = store.getState().applyJournalMove({
      kind: "document",
      id: "a",
      parentId: "f",
      index: 0,
    });
    expect(store.getState().journal.library.documents[0]?.folderId).toBe("f");
    store.getState().restoreJournal(before);
    expect(store.getState().journal.library.documents[0]?.folderId).toBeNull();
  });

  it("opens and closes the spotlight", () => {
    const store = createAppStore();
    store.getState().openJournalSpotlight({
      documentId: "a",
      title: "Carta",
      document: null,
      revealed: true,
    });
    expect(store.getState().journal.spotlight?.documentId).toBe("a");
    store.getState().closeJournalSpotlight();
    expect(store.getState().journal.spotlight).toBeNull();
  });

  it("ignores a load answer that arrives after a newer one", () => {
    const store = createAppStore();
    const old = store.getState().startJournalLoad();
    const fresh = store.getState().startJournalLoad();
    store.getState().finishJournalLoad(fresh, { folders: [], documents: [doc("new")] });
    store.getState().finishJournalLoad(old, { folders: [], documents: [doc("old")] });
    store.getState().failJournalLoad(old, "erro");
    expect(store.getState().journal.library.documents.map((entry) => entry.id)).toEqual(["new"]);
    expect(store.getState().journal.library.status).toBe("ready");
  });
});
