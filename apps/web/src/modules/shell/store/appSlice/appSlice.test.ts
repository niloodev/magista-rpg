import { createEmptySheet, type ICharacter, type ISession } from "@magista/shared";
import { describe, expect, it } from "vitest";

import { createAppStore } from "./appSlice";

const gm: ISession = { account: { id: "gm", login: "mestre", role: "GM" } };
const player: ISession = { account: { id: "p1", login: "ana", role: "PLAYER" } };

const character: ICharacter = {
  id: "c1",
  name: "Zarkov",
  avatarUrl: null,
  artUrl: null,
  avatarThumbUrl: null,
  artThumbUrl: null,
  figureUrl: null,
  figureThumbUrl: null,
  tokenStyle: "portrait",
  showTokenName: true,
  sheet: createEmptySheet(),
  sheetVersion: 1,
  features: [],
  updatedAt: "v1",
};

const dataOf = (store: ReturnType<typeof createAppStore>) =>
  JSON.parse(
    JSON.stringify(store.getState(), (key, value: unknown) => (key === "loadSeq" ? 0 : value)),
  ) as Record<string, unknown>;

/** A store with something of the GM in every slice. */
function usedByGm() {
  const store = createAppStore();
  store.getState().setSession(gm);
  store.setState((state) => ({
    table: { ...state.table, rollsLoaded: true, connection: "connected" },
    library: { ...state.library, status: "ready", query: "vampiro" },
    marked: { ...state.marked, ownIds: ["c1"] },
    arena: { ...state.arena, status: "ready", viewSceneId: "s1" },
    imageLibrary: { ...state.imageLibrary, status: "ready", loadedAt: 1 },
    journal: { ...state.journal, expandedFolderIds: ["f1"] },
  }));
  store.getState().startSheetLoad("c1");
  store.getState().finishSheetLoad(character);
  return store;
}

describe("session changes in the app store", () => {
  it("leaves nothing of the previous account after a logout or another login", () => {
    const store = usedByGm();
    store.getState().setSession(null);
    const clean = createAppStore();
    clean.getState().setSession(null);
    expect(dataOf(store)).toEqual(dataOf(clean));
    const switched = usedByGm();
    switched.getState().setSession(player);
    clean.getState().setSession(player);
    expect(dataOf(switched)).toEqual(dataOf(clean));
  });

  it("keeps everything when the same account is loaded again", () => {
    const store = usedByGm();
    const before = store.getState();
    store.getState().setSession({ account: { ...gm.account, login: "novo nome" } });
    expect(store.getState().library).toBe(before.library);
    expect(store.getState().sheets).toBe(before.sheets);
    expect(store.getState().session.data?.account.login).toBe("novo nome");
  });

  it("refuses a journal answer asked by the previous account", () => {
    const store = usedByGm();
    const asked = store.getState().startJournalLoad();
    store.getState().setSession(null);
    store.getState().setSession(player);
    const own = store.getState().startJournalLoad();
    expect(own).not.toBe(asked);
    store.getState().failJournalLoad(asked, "resposta do Mestre");
    expect(store.getState().journal.library).toMatchObject({ status: "loading", error: null });
  });

  it("gives an unsaved draft back only to the account that wrote it", () => {
    const store = usedByGm();
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "rascunho"));
    store.getState().setSession(null);
    store.getState().setSession(gm);
    expect(store.getState().sheets.c1?.character?.sheet.identity.alignmentNote).toBe("rascunho");
    store.getState().setSession(null);
    store.getState().setSession(player);
    expect(store.getState().sheets).toEqual({});
  });
});
