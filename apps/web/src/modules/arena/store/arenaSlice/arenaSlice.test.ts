import {
  WORLD_PARTY_ID,
  emptyFogMask,
  encodeFogMask,
  fillFog,
  type IArenaToken,
  type IArenaView,
} from "@magista/shared";
import { describe, expect, it } from "vitest";

import { createAppStore } from "@/modules/shell/store/appSlice/appSlice";

function token(id: string, extra: Partial<IArenaToken> = {}): IArenaToken {
  return {
    id,
    sceneId: "s1",
    characterId: null,
    name: id,
    imageUrl: null,
    imageThumbUrl: null,
    style: "portrait",
    showName: true,
    x: 0,
    y: 0,
    size: 140,
    hidden: false,
    position: 0,
    initiativeBonus: 0,
    ...extra,
  };
}

const view: IArenaView = {
  activeSceneId: "s1",
  scene: {
    id: "s1",
    name: "Ruínas",
    folderId: null,
    mapUrl: null,
    mapThumbUrl: null,
    width: 1750,
    height: 1750,
    mapWidth: null,
    mapHeight: null,
    position: 0,
  },
  tokens: [token("a", { position: 0 }), token("b", { position: 1, characterId: "c1" })],
  controllableCharacterIds: [],
  statuses: {},
  turnOrder: { sceneId: "s1", round: 1, currentTokenId: null, entries: [] },
  worldLive: false,
  world: null,
};

function loaded() {
  const store = createAppStore();
  store.getState().startArenaLoad();
  store.getState().finishArenaLoad(view);
  return store;
}

describe("arena slice", () => {
  it("replaces the turn order of the scene on screen only", () => {
    const store = loaded();
    const order = {
      sceneId: "s1",
      round: 2,
      currentTokenId: "a",
      entries: [{ tokenId: "a", initiative: 14 }],
    };
    const view = store.getState().arena.view;
    store.getState().applyArenaTurns({ ...order, sceneId: "other" });
    expect(store.getState().arena.turnOrder?.round).toBe(1);
    store.getState().applyArenaTurns(order);
    expect(store.getState().arena.turnOrder).toEqual(order);
    expect(store.getState().arena.view).toBe(view);
    const before = store.getState().arena;
    store.getState().applyArenaTurns({ ...order, entries: [...order.entries] });
    expect(store.getState().arena).toBe(before);
  });

  it("spins the lines of tokens rolling initiative until their reveal", () => {
    const store = loaded();
    store.getState().markTurnRolling({ sceneId: "other", tokenIds: ["a"], revealInMs: 3000 }, 0);
    expect(store.getState().arena.turnRolling).toEqual({});
    store.getState().markTurnRolling({ sceneId: "s1", tokenIds: ["a", "b"], revealInMs: 3000 }, 0);
    store.getState().markTurnRolling({ sceneId: "s1", tokenIds: ["b"], revealInMs: 3000 }, 1000);
    store.getState().expireTurnRolling(3000);
    expect(store.getState().arena.turnRolling).toEqual({ b: 4000 });
    store.getState().expireTurnRolling(4000);
    expect(store.getState().arena.turnRolling).toEqual({});
  });

  it("loads once and refreshes without going back to loading", () => {
    const store = createAppStore();
    store.getState().startArenaLoad();
    expect(store.getState().arena.status).toBe("loading");
    store.getState().finishArenaLoad(view);
    store.getState().startArenaLoad();
    expect(store.getState().arena).toMatchObject({
      status: "ready",
      view: { scene: { id: "s1" } },
    });
    store.getState().failArenaLoad("falhou");
    expect(store.getState().arena).toMatchObject({ status: "ready", error: "falhou" });
  });

  it("upserts tokens of the shown scene only and keeps the drawing order", () => {
    const store = loaded();
    store.getState().applyArenaToken(token("c", { position: 2 }));
    store.getState().applyArenaToken(token("a", { position: 0, x: 50 }));
    store.getState().applyArenaToken(token("z", { sceneId: "other" }));
    expect(store.getState().arena.view?.tokens.map((entry) => [entry.id, entry.x])).toEqual([
      ["a", 50],
      ["b", 0],
      ["c", 0],
    ]);
  });

  it("applies and removes a batch of tokens in one update", () => {
    const store = loaded();
    store.getState().selectArenaTokens(["a", "b"], "replace");
    const before = store.getState().arena.view;
    store.getState().applyArenaTokens([]);
    expect(store.getState().arena.view).toBe(before);
    store.getState().applyArenaTokens([token("a", { x: 5, y: 6 }), token("b", { x: 7, y: 8 })]);
    const moved = store.getState().arena.view?.tokens ?? [];
    expect(moved.find((entry) => entry.id === "a")).toMatchObject({ x: 5, y: 6 });
    expect(moved.find((entry) => entry.id === "b")).toMatchObject({ x: 7, y: 8 });
    store.getState().removeArenaTokens([
      { id: "a", sceneId: moved[0]!.sceneId },
      { id: "b", sceneId: "other-scene" },
    ]);
    expect(store.getState().arena.view?.tokens.map((entry) => entry.id)).not.toContain("a");
    expect(store.getState().arena.view?.tokens.map((entry) => entry.id)).toContain("b");
    expect(store.getState().arena.selectedTokenIds).toEqual(["b"]);
  });

  it("drops the selection when its token is removed or disappears on reload", () => {
    const store = loaded();
    store.getState().selectArenaTokens(["a", "b"], "replace");
    store.getState().removeArenaToken({ id: "b", sceneId: "s1" });
    expect(store.getState().arena.selectedTokenIds).toEqual(["a"]);
    store.getState().finishArenaLoad({ ...view, tokens: [token("b")] });
    expect(store.getState().arena.selectedTokenIds).toEqual([]);
  });

  it("replaces, adds to and toggles the selection", () => {
    const store = loaded();
    store.getState().selectArenaTokens(["a"], "replace");
    store.getState().selectArenaTokens(["b"], "add");
    expect(store.getState().arena.selectedTokenIds).toEqual(["a", "b"]);
    store.getState().selectArenaTokens(["a"], "toggle");
    expect(store.getState().arena.selectedTokenIds).toEqual(["b"]);
    store.getState().selectArenaTokens([], "replace");
    expect(store.getState().arena.selectedTokenIds).toEqual([]);
  });

  it("moves tokens locally before the server confirms", () => {
    const store = loaded();
    store.getState().placeArenaTokens([
      { tokenId: "a", x: 5, y: 6 },
      { tokenId: "b", x: 300, y: 40 },
    ]);
    expect(store.getState().arena.view?.tokens.map((entry) => [entry.x, entry.y])).toEqual([
      [5, 6],
      [300, 40],
    ]);
  });

  it("patches size and visibility locally", () => {
    const store = loaded();
    store.getState().patchArenaTokens([
      { id: "a", size: 200 },
      { id: "b", hidden: true },
    ]);
    expect(store.getState().arena.view?.tokens.map((entry) => [entry.size, entry.hidden])).toEqual([
      [200, false],
      [140, true],
    ]);
  });

  it("loads the scene library and moves scenes between folders, with undo", () => {
    const store = createAppStore();
    store.getState().startArenaLibraryLoad();
    store.getState().finishArenaLibraryLoad({
      scenes: [
        {
          id: "a",
          name: "A",
          folderId: null,
          mapUrl: null,
          mapThumbUrl: null,
          width: 1750,
          height: 1750,
          mapWidth: null,
          mapHeight: null,
          position: 0,
        },
        {
          id: "b",
          name: "B",
          folderId: null,
          mapUrl: null,
          mapThumbUrl: null,
          width: 1750,
          height: 1750,
          mapWidth: null,
          mapHeight: null,
          position: 1,
        },
      ],
      folders: [{ id: "f", name: "Pasta", parentId: null, position: 0 }],
    });
    const snapshot = store
      .getState()
      .applyArenaLibraryMove({ kind: "scene", id: "b", parentId: "f", index: 0 });
    expect(store.getState().arena.library.scenes.find((scene) => scene.id === "b")).toMatchObject({
      folderId: "f",
      position: 0,
    });
    store.getState().restoreArenaLibrary(snapshot);
    expect(
      store.getState().arena.library.scenes.find((scene) => scene.id === "b")?.folderId,
    ).toBeNull();
  });

  it("tracks expanded scene folders and drops the ones that disappear", () => {
    const store = createAppStore();
    store.getState().toggleArenaFolder("f");
    store.getState().expandArenaFolders(["g", "f"]);
    expect(store.getState().arena.expandedFolderIds).toEqual(["f", "g"]);
    store.getState().finishArenaLibraryLoad({
      scenes: [],
      folders: [{ id: "g", name: "G", parentId: null, position: 0 }],
    });
    expect(store.getState().arena.expandedFolderIds).toEqual(["g"]);
    store.getState().toggleArenaFolder("g");
    expect(store.getState().arena.expandedFolderIds).toEqual([]);
  });

  it("stacks sheet windows, brings a reopened one to the front and keeps at most four", () => {
    const store = createAppStore();
    for (const id of ["a", "b", "c"]) store.getState().openArenaSheet(id);
    store.getState().openArenaSheet("a");
    expect(store.getState().arena.openSheets).toEqual(["b", "c", "a"]);
    store.getState().openArenaSheet("d");
    store.getState().openArenaSheet("e");
    expect(store.getState().arena.openSheets).toEqual(["c", "a", "d", "e"]);
    expect(store.getState().arena.sheetSlots).toEqual({ c: 2, a: 0, d: 3, e: 1 });
    store.getState().closeArenaSheet("a");
    expect(store.getState().arena.openSheets).toEqual(["c", "d", "e"]);
    store.getState().openArenaSheet("f");
    expect(store.getState().arena.sheetSlots.f).toBe(0);
  });

  it("docks a sheet as a tab, moves it between sides, takes it back to a window and closes it", () => {
    const store = createAppStore();
    store.getState().openArenaSheet("a");
    store.getState().openArenaSheet("b");
    store.getState().dockArenaSheet("a", "right");
    expect(store.getState().arena).toMatchObject({
      openSheets: ["b"],
      docked: { left: [], right: ["a"] },
      dockTab: { left: null, right: "a" },
    });
    store.getState().dockArenaSheet("a", "left");
    expect(store.getState().arena).toMatchObject({
      docked: { left: ["a"], right: [] },
      dockTab: { left: "a", right: null },
    });
    store.getState().undockArenaSheet("a");
    expect(store.getState().arena).toMatchObject({
      openSheets: ["b", "a"],
      docked: { left: [], right: [] },
      dockTab: { left: null, right: null },
    });
    store.getState().dockArenaSheet("b", "right");
    store.getState().showDockTab("right", null);
    store.getState().closeDockedSheet("b");
    expect(store.getState().arena.docked.right).toEqual([]);
  });
});

describe("arena slice: token status", () => {
  const status = { health: { current: 5, max: 10 }, sanity: { current: null, max: null } };

  it("applies statuses of the shown scene and drops the ones taken away", () => {
    const store = loaded();
    const access = { public: false, accountIds: ["bob"] };
    store.getState().applyArenaStatus({
      sceneId: "s1",
      entries: [
        { tokenId: "a", status, access },
        { tokenId: "b", status },
      ],
    });
    store
      .getState()
      .applyArenaStatus({ sceneId: "other", entries: [{ tokenId: "a", status: null }] });
    expect(store.getState().arena.view?.statuses).toEqual({ a: status, b: status });
    expect(store.getState().arena.view?.statusAccess).toEqual({ a: access });
    store.getState().applyArenaStatus({ sceneId: "s1", entries: [{ tokenId: "a", status: null }] });
    expect(Object.keys(store.getState().arena.view?.statuses ?? {})).toEqual(["b"]);
  });

  it("follows a character only on tokens whose status is already shown", () => {
    const store = loaded();
    const before = store.getState().arena.view;
    store.getState().applyCharacterStatus("c1", status);
    expect(store.getState().arena.view).toBe(before);
    store.getState().applyArenaStatus({ sceneId: "s1", entries: [{ tokenId: "b", status }] });
    const healed = { ...status, health: { current: 9, max: 10 } };
    store.getState().applyCharacterStatus("c1", healed);
    expect(store.getState().arena.view?.statuses.b).toEqual(healed);
  });

  it("keeps the copied tokens when leaving the Arena", () => {
    const store = loaded();
    store.getState().copyArenaTokens([token("a")]);
    store.getState().resetArena();
    expect(store.getState().arena.view).toBeNull();
    expect(store.getState().arena.tokenClipboard.map((copied) => copied.id)).toEqual(["a"]);
  });
});

describe("arena slice: world map", () => {
  const world: IArenaView = {
    ...view,
    scene: null,
    tokens: [],
    turnOrder: null,
    worldLive: true,
    world: { party: { x: 100, y: 100 }, fog: encodeFogMask(emptyFogMask()), fogVersion: 2 },
  };

  it("keeps the party selected across reloads and moves it", () => {
    const store = createAppStore();
    store.getState().finishArenaLoad(world);
    store.getState().selectArenaTokens([WORLD_PARTY_ID], "replace");
    store.getState().finishArenaLoad(world);
    expect(store.getState().arena.selectedTokenIds).toEqual([WORLD_PARTY_ID]);
    store.getState().applyWorldParty({ x: 300, y: 40 });
    expect(store.getState().arena.view?.world?.party).toEqual({ x: 300, y: 40 });
  });

  it("applies only newer fog versions", () => {
    const store = createAppStore();
    store.getState().finishArenaLoad(world);
    const hidden = encodeFogMask(fillFog("hide"));
    store.getState().applyWorldFog({ fog: hidden, fogVersion: 2 });
    expect(store.getState().arena.view?.world?.fog).toBe(encodeFogMask(emptyFogMask()));
    store.getState().applyWorldFog({ fog: hidden, fogVersion: 3 });
    expect(store.getState().arena.view?.world).toMatchObject({ fog: hidden, fogVersion: 3 });
  });

  it("ignores world events while a scene is shown", () => {
    const store = loaded();
    store.getState().applyWorldParty({ x: 1, y: 1 });
    expect(store.getState().arena.view?.world).toBeNull();
  });
});

describe("events that arrive while the Arena loads", () => {
  const world = {
    party: { x: 1, y: 1 },
    fog: encodeFogMask(emptyFogMask()),
    fogVersion: 1,
  };

  it("applies them again over the older answer", () => {
    const store = loaded();
    store.getState().startArenaLoad();
    store.getState().applyArenaToken(token("a", { x: 70 }));
    store.getState().removeArenaToken({ id: "b", sceneId: "s1" });
    store.getState().applyArenaTokens([token("c", { position: 2 })]);
    store.getState().finishArenaLoad(view);
    const tokens = store.getState().arena.view?.tokens ?? [];
    expect(tokens.map(({ id, x }) => [id, x])).toEqual([
      ["a", 70],
      ["c", 0],
    ]);
  });

  it("keeps the newer fog and party of the world map", () => {
    const store = loaded();
    const shown = { ...view, scene: null, tokens: [], world };
    store.getState().finishArenaLoad(shown);
    store.getState().startArenaLoad();
    const fog = encodeFogMask(fillFog("hide"));
    store.getState().applyWorldFog({ fog, fogVersion: 2 });
    store.getState().applyWorldParty({ x: 9, y: 9 });
    store.getState().finishArenaLoad(shown);
    expect(store.getState().arena.view?.world).toEqual({
      party: { x: 9, y: 9 },
      fog,
      fogVersion: 2,
    });
  });

  it("applies events of the scene being opened, and nothing from before the load", () => {
    const store = loaded();
    store.getState().applyArenaToken(token("a", { x: 70 }));
    store.getState().startArenaLoad();
    store.getState().applyArenaToken(token("d", { sceneId: "s2", x: 5 }));
    store.getState().finishArenaLoad({
      ...view,
      scene: view.scene && { ...view.scene, id: "s2" },
      tokens: [token("d", { sceneId: "s2" })],
    });
    expect(store.getState().arena.view?.tokens).toEqual([token("d", { sceneId: "s2", x: 5 })]);
    store.getState().startArenaLoad();
    store.getState().finishArenaLoad(view);
    expect(store.getState().arena.view?.tokens[0]?.x).toBe(0);
  });

  it("keeps a token created and selected during the load selected", () => {
    const store = loaded();
    store.getState().startArenaLoad();
    store.getState().applyArenaToken(token("new"));
    store.getState().selectArenaTokens(["new"], "replace");
    store.getState().finishArenaLoad(view);
    expect(store.getState().arena.selectedTokenIds).toEqual(["new"]);
  });

  it("forgets them when the load fails", () => {
    const store = loaded();
    store.getState().startArenaLoad();
    store.getState().applyArenaToken(token("a", { x: 70 }));
    store.getState().failArenaLoad("Falhou");
    expect(store.getState().arena.view?.tokens[0]?.x).toBe(70);
    store.getState().finishArenaLoad(view);
    expect(store.getState().arena.view?.tokens[0]?.x).toBe(0);
  });
});

describe("placing tokens", () => {
  it("changes nothing when they are already there", () => {
    const store = loaded();
    store.getState().placeArenaTokens([{ tokenId: "a", x: 5, y: 0 }]);
    const before = store.getState().arena;
    store.getState().placeArenaTokens([{ tokenId: "a", x: 5, y: 0 }]);
    store.getState().placeArenaTokens([]);
    expect(store.getState().arena).toBe(before);
  });
});
