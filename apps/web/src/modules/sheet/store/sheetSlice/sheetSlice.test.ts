import { createEmptySheet, type ICharacter, type ISession } from "@magista/shared";
import { describe, expect, it } from "vitest";

import { createAppStore } from "@/modules/shell/store/appSlice/appSlice";

import { sheetNames, unsavedSheetIds } from "./sheetSlice.utils";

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

const GM_SESSION: ISession = { account: { id: "gm", login: "mestre", role: "GM" } };

function loaded(session: ISession | null = null) {
  const store = createAppStore();
  store.getState().setSession(session);
  store.getState().startSheetLoad(character.id);
  store.getState().finishSheetLoad(character);
  return store;
}

const entry = (store: ReturnType<typeof createAppStore>, id = "c1") => store.getState().sheets[id];

describe("sheet slice", () => {
  it("tracks local edits as pending revisions until saved, keeping the new server version", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "x"));
    expect(entry(store)).toMatchObject({
      revision: 1,
      savedRevision: 0,
      saveStatus: "pending",
    });
    expect(character.sheet.identity.alignmentNote).toBe("");
    store.getState().markSheetSaved("c1", 1, "v2");
    expect(entry(store)).toMatchObject({
      saveStatus: "saved",
      character: { updatedAt: "v2" },
    });
  });

  it("applies feature tags without touching the draft or the save state", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "x"));
    store.getState().applySheetFeatures({ id: "c1", features: ["marked"] });
    store.getState().applySheetFeatures({ id: "other", features: [] });
    expect(entry(store)).toMatchObject({
      revision: 1,
      saveStatus: "pending",
      character: { features: ["marked"] },
    });
  });

  it("applies image changes without touching the draft or the save state", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "x"));
    store.getState().applySheetImages({
      id: "c1",
      avatarUrl: null,
      artUrl: "/media/art.png",
      avatarThumbUrl: null,
      artThumbUrl: null,
      figureUrl: null,
      figureThumbUrl: null,
      tokenStyle: "portrait",
      showTokenName: true,
    });
    store.getState().applySheetImages({
      id: "other",
      avatarUrl: "/media/no.png",
      artUrl: null,
      avatarThumbUrl: null,
      artThumbUrl: null,
      figureUrl: null,
      figureThumbUrl: null,
      tokenStyle: "portrait",
      showTokenName: true,
    });
    expect(entry(store)).toMatchObject({
      revision: 1,
      saveStatus: "pending",
      character: { artUrl: "/media/art.png", avatarUrl: null, updatedAt: "v1" },
    });
    expect(entry(store)?.character?.sheet.identity.alignmentNote).toBe("x");
  });

  it("keeps pending when a newer edit happened during the save", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "a"));
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "b"));
    store.getState().markSheetSaved("c1", 1, "v2");
    expect(entry(store)?.saveStatus).toBe("pending");
  });

  it("takes damage from the Arena on top of the version it changed, and asks for the sheet otherwise", () => {
    const store = loaded();
    const { resources } = createEmptySheet();
    const damaged = { ...resources, health: { current: 7, max: 20 } };
    const event = { id: "c1", resources: damaged, updatedAt: "v8" };
    const apply = store.getState().applyRemoteResources;
    expect(apply({ ...event, previousUpdatedAt: "v7" })).toBe(false);
    expect(entry(store)?.character?.updatedAt).toBe(character.updatedAt);
    expect(apply({ ...event, previousUpdatedAt: character.updatedAt })).toBe(true);
    expect(entry(store)?.character).toMatchObject({
      name: character.name,
      updatedAt: "v8",
      sheet: { resources: { health: { current: 7, max: 20 } } },
    });
    expect(apply({ ...event, previousUpdatedAt: "v6", updatedAt: "v7" })).toBe(true);
    expect(apply({ ...event, id: "closed", previousUpdatedAt: "v1" })).toBe(true);
  });

  it("keeps the draft when Arena damage arrives, and takes only what it did not touch", () => {
    const store = loaded();
    const { editSheet, applyRemoteResources } = store.getState();
    editSheet("c1", (sheet) => void (sheet.resources.sanity = { current: 3, max: null }));
    const { resources } = createEmptySheet();
    applyRemoteResources({
      id: "c1",
      resources: { ...resources, health: { current: 7, max: null } },
      previousUpdatedAt: character.updatedAt,
      updatedAt: "v8",
    });
    expect(entry(store)).toMatchObject({
      saveStatus: "pending",
      character: {
        updatedAt: "v8",
        sheet: { resources: { health: { current: 7 }, sanity: { current: 3 } } },
      },
    });
  });

  it("keeps the same sheet object once a save is stored, so nothing derived from it is redone", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "a"));
    const edited = entry(store)?.character;
    store.getState().markSheetSaved("c1", 1, "v2");
    expect(entry(store)?.character?.sheet).toBe(edited?.sheet);
    expect(entry(store)?.character?.features).toBe(edited?.features);
  });

  it("releases a sheet that left the screen only when nothing waits to be saved", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "a"));
    store.getState().releaseSheet("c1");
    expect(entry(store)?.saveStatus).toBe("pending");
    store.getState().markSheetSaved("c1", 1, "v2");
    store.getState().releaseSheet("c1");
    expect(entry(store)).toBeUndefined();
  });

  it("keeps the newer remote version when the answer of an older save arrives late", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "a"));
    store.getState().markSheetSaving("c1");
    const remoteSheet = createEmptySheet();
    remoteSheet.resources.health = { current: 7, max: 20 };
    store.getState().applyRemoteCharacter({ ...character, sheet: remoteSheet, updatedAt: "v3" });
    store.getState().markSheetSaved("c1", 1, "v2");
    expect(entry(store)).toMatchObject({
      saveStatus: "saved",
      savedRevision: 1,
      character: { updatedAt: "v3" },
      baseResources: { health: { current: 7, max: 20 } },
    });
  });

  it("keeps Arena damage that arrives during a save, even with another edit pending", () => {
    const store = loaded();
    const { editSheet, markSheetSaving, applyRemoteCharacter, markSheetSaved } = store.getState();
    editSheet("c1", (sheet) => void (sheet.resources.health = { current: 15, max: null }));
    markSheetSaving("c1");
    editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "nova"));
    const damaged = createEmptySheet();
    damaged.resources.health = { current: 12, max: null };
    applyRemoteCharacter({ ...character, sheet: damaged, updatedAt: "v3" });
    markSheetSaved("c1", 1, "v2");
    expect(entry(store)).toMatchObject({ saveStatus: "pending", character: { updatedAt: "v3" } });
    expect(entry(store)?.character?.sheet.resources.health.current).toBe(12);
    applyRemoteCharacter({ ...character, sheet: damaged, updatedAt: "v3" });
    expect(entry(store)?.character?.sheet.resources.health.current).toBe(12);
    expect(entry(store)?.character?.sheet.identity.alignmentNote).toBe("nova");
  });

  it("keeps health edited again during the save over the remote value", () => {
    const store = loaded();
    const { editSheet, markSheetSaving, applyRemoteCharacter, markSheetSaved } = store.getState();
    editSheet("c1", (sheet) => void (sheet.resources.health = { current: 15, max: null }));
    markSheetSaving("c1");
    editSheet("c1", (sheet) => void (sheet.resources.health.current = 14));
    const damaged = createEmptySheet();
    damaged.resources.health = { current: 12, max: null };
    applyRemoteCharacter({ ...character, sheet: damaged, updatedAt: "v3" });
    markSheetSaved("c1", 1, "v2");
    expect(entry(store)?.character?.sheet.resources.health.current).toBe(14);
  });

  it("forgets a sheet the account lost, so its draft no longer counts as unsaved", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "a"));
    expect(unsavedSheetIds(store.getState().sheets)).toEqual(["c1"]);
    store.getState().dropSheet("c1", "Você não tem acesso a esta ficha.");
    expect(unsavedSheetIds(store.getState().sheets)).toEqual([]);
    expect(entry(store)).toMatchObject({
      status: "error",
      character: null,
      error: "Você não tem acesso a esta ficha.",
    });
  });

  it("ignores save results that belong to another character", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "a"));
    store.getState().markSheetSaved("outro", 1, "v9");
    store.getState().markSheetSaveFailed("outro", "erro");
    expect(entry(store)).toMatchObject({
      saveStatus: "pending",
      character: { updatedAt: "v1" },
    });
  });

  it("replaces the sheet with remote updates when nothing is pending", () => {
    const store = loaded();
    store.getState().applyRemoteCharacter({ ...character, name: "Remoto", updatedAt: "v2" });
    expect(entry(store)?.character).toMatchObject({ name: "Remoto", updatedAt: "v2" });
    store.getState().applyRemoteCharacter({ ...character, id: "outro" });
    expect(entry(store)?.character?.id).toBe("c1");
  });

  it("merges GM-only fields into pending local edits instead of dropping the remote update", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => {
      sheet.identity.alignmentNote = "local";
      sheet.resources.health = { current: 30, max: 30 };
    });
    const remoteSheet = createEmptySheet();
    remoteSheet.identity.level = 4;
    remoteSheet.identity.class = "executor";
    remoteSheet.resources.health = { current: 12, max: 24 };
    store.getState().applyRemoteCharacter({ ...character, sheet: remoteSheet, updatedAt: "v2" });
    const state = entry(store)!;
    expect(state.character?.updatedAt).toBe("v2");
    expect(state.character?.sheet.identity).toMatchObject({
      class: "executor",
      level: 4,
      alignmentNote: "local",
    });
    expect(state.character?.sheet.resources.health).toEqual({ current: 24, max: 24 });
    expect(state.saveStatus).toBe("pending");
  });

  it("keeps the whole pending draft when the GM is the one viewing", () => {
    const store = loaded(GM_SESSION);
    store.getState().editSheet("c1", (sheet) => {
      sheet.identity.level = 7;
      sheet.resources.health = { current: 40, max: 40 };
    });
    const remoteSheet = createEmptySheet();
    remoteSheet.identity.level = 3;
    store.getState().applyRemoteCharacter({ ...character, sheet: remoteSheet, updatedAt: "v2" });
    const state = entry(store)!;
    expect(state.character?.updatedAt).toBe("v2");
    expect(state.character?.sheet.identity.level).toBe(7);
    expect(state.character?.sheet.resources.health).toEqual({ current: 40, max: 40 });
    expect(state.saveStatus).toBe("pending");
  });

  it("takes damage applied from the Arena when the draft did not touch the resource", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => {
      sheet.identity.alignmentNote = "local";
      sheet.resources.sanity = { current: 5, max: null };
    });
    const remoteSheet = createEmptySheet();
    remoteSheet.resources.health = { current: 3, max: null };
    remoteSheet.resources.sanity = { current: 9, max: null };
    store.getState().applyRemoteCharacter({ ...character, sheet: remoteSheet, updatedAt: "v2" });
    const sheet = entry(store)!.character?.sheet;
    expect(sheet?.identity.alignmentNote).toBe("local");
    expect(sheet?.resources.health.current).toBe(3);
    expect(sheet?.resources.sanity.current).toBe(5);
  });

  it("takes Arena damage into the GM draft too, after a save moved the base", () => {
    const store = loaded(GM_SESSION);
    store.getState().editSheet("c1", (sheet) => {
      sheet.resources.health = { current: 20, max: 20 };
    });
    store.getState().markSheetSaving("c1");
    store.getState().markSheetSaved("c1", 1, "v2");
    store.getState().editSheet("c1", (sheet) => {
      sheet.identity.level = 5;
    });
    const remoteSheet = createEmptySheet();
    remoteSheet.resources.health = { current: 14, max: 20 };
    store.getState().applyRemoteCharacter({ ...character, sheet: remoteSheet, updatedAt: "v3" });
    const sheet = entry(store)!.character?.sheet;
    expect(sheet?.identity.level).toBe(5);
    expect(sheet?.resources.health).toEqual({ current: 14, max: 20 });
  });

  it("replaces the character after a level up and marks it saved", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "x"));
    store.getState().replaceCharacter({ ...character, name: "Novo" });
    expect(entry(store)).toMatchObject({ savedRevision: 1, saveStatus: "saved" });
  });

  it("keeps each open sheet apart and ignores answers for sheets that were never opened", () => {
    const store = loaded();
    const other = { ...character, id: "c2", name: "Helena" };
    store.getState().finishSheetLoad(other);
    expect(entry(store, "c2")).toBeUndefined();
    store.getState().startSheetLoad("c2");
    store.getState().finishSheetLoad(other);
    store.getState().editSheet("c2", (sheet) => void (sheet.identity.alignmentNote = "b"));
    expect(entry(store, "c1")).toMatchObject({ revision: 0, saveStatus: "idle" });
    expect(entry(store, "c2")).toMatchObject({ revision: 1, saveStatus: "pending" });
    store.getState().failSheetLoad("c3", "Ficha não encontrada.");
    expect(entry(store, "c3")).toBeUndefined();
    store.getState().startSheetLoad("c3");
    store.getState().failSheetLoad("c3", "Ficha não encontrada.");
    expect(entry(store, "c3")).toMatchObject({ status: "error", error: "Ficha não encontrada." });
  });

  it("keeps the pending draft when the same sheet is opened again (docked, undocked)", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "rascunho"));
    store.getState().startSheetLoad("c1");
    expect(entry(store)).toMatchObject({ status: "ready", revision: 1, saveStatus: "pending" });
    store.getState().finishSheetLoad({ ...character, updatedAt: "v2" });
    expect(entry(store)?.character).toMatchObject({ updatedAt: "v2" });
    expect(entry(store)?.character?.sheet.identity.alignmentNote).toBe("rascunho");
    expect(entry(store)?.saveStatus).toBe("pending");
  });

  it("starts over when a sheet without pending edits is opened again", () => {
    const store = loaded();
    store.getState().startSheetLoad("c1");
    expect(entry(store)).toMatchObject({ status: "loading", character: null });
  });

  it("ignores a late server answer older than the sheet already shown", () => {
    const store = loaded();
    store.getState().markSheetSaved("c1", 0, "v3");
    store.getState().applyRemoteCharacter({ ...character, name: "Velho", updatedAt: "v2" });
    expect(entry(store)?.character).toMatchObject({ name: "Zarkov", updatedAt: "v3" });
  });

  it("keeps the pending draft when reloading it fails", () => {
    const store = loaded();
    store.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "rascunho"));
    store.getState().startSheetLoad("c1");
    store.getState().failSheetLoad("c1", "Erro interno do servidor.");
    expect(entry(store)).toMatchObject({
      status: "ready",
      saveStatus: "pending",
      error: "Erro interno do servidor.",
    });
    expect(entry(store)?.character?.sheet.identity.alignmentNote).toBe("rascunho");
    store.getState().finishSheetLoad({ ...character, updatedAt: "v2" });
    expect(entry(store)).toMatchObject({ error: null, saveStatus: "pending" });
  });

  it("drops the draft when another account opens the sheet in the same tab", () => {
    const other = loaded();
    other.getState().editSheet("c1", (sheet) => void (sheet.identity.alignmentNote = "rascunho"));
    other.getState().setSession({ account: { id: "outra", login: "outra", role: "PLAYER" } });
    other.getState().startSheetLoad("c1");
    expect(entry(other)).toMatchObject({ status: "loading", character: null, accountId: "outra" });
  });
});

describe("sheetNames", () => {
  it("is computed once per sheets object", () => {
    const sheets = {};
    expect(sheetNames(sheets)).toBe(sheetNames(sheets));
    expect(sheetNames({})).not.toBe(sheetNames(sheets));
  });
});
