import {
  ARENA_PLAYER_TOKENS_PER_SHEET,
  ARENA_MAP_MAX_BYTES,
  emptyFogMask,
  encodeFogMask,
  type IArenaFolder,
  type IArenaScene,
  type IArenaToken,
  type IArenaTurnOrder,
  type IArenaTokenStatus,
  type ICharacter,
  type ISheetEffects,
} from "@magista/shared";
import { describe, expect, it, vi } from "vitest";

import type { IArenaResourceModels } from "@/core/models/arenaResource";
import type { IArenaSceneModels } from "@/core/models/arenaScene";
import type { IArenaSceneFolderModels } from "@/core/models/arenaSceneFolder";
import type {
  IArenaMoveGuard,
  IArenaTokenModels,
  IArenaTokenMove,
  IArenaTokenStatusRow,
  IUpdateArenaTokenRow,
} from "@/core/models/arenaToken";
import type { IArenaImageStore } from "@/core/services/media";

import { createArenaController } from "./arena";
import { arenaErrors } from "./arena.errors";

const LIVE = "6f1c0b2e-8a43-4c4e-9b8d-2f3a1c5d7e90";
const PREP = "7a2d1c3f-9b54-4d5f-8c9e-3a4b2d6e8f01";
const ANA = "8b3e2d40-ac65-4e60-9daf-4b5c3e7f9012";
const BRUNO = "9c4f3e51-bd76-4f71-8eb0-5c6d4f8a0123";
const T_ANA = "1f2e3d4c-5b6a-4978-8a9b-0c1d2e3f4a5b";
const T_BRUNO = "2a3b4c5d-6e7f-4809-9a1b-2c3d4e5f6a7b";
const OWN_IMAGE = "arena/tokens/wolf/full.webp";
const T_WOLF = "3b4c5d6e-7f80-4910-8b2c-3d4e5f6a7b8c";
const T_HIDDEN = "4c5d6e7f-8091-4a21-9c3d-4e5f6a7b8c9d";
const T_PREP = "5d6e7f80-91a2-4b32-8d4e-5f6a7b8c9dae";
const F_ROOT = "7f8091a2-b3c4-4d54-8e6f-7a8b9cadbecf";
const F_CHILD = "8091a2b3-c4d5-4e65-9f70-8b9cadbecfd0";
const MISSING = "6e7f8091-a2b3-4c43-9e5f-6a7b8c9daebf";

const LIB_MAP = "9d4f5e60-7b82-4c3d-8e4f-5a6b7c8d9e0f";
const LIB_HUGE = "ae506f71-8c93-4d4e-9f50-6b7c8d9e0f1a";

const libraryAsset = (id: string, side: number) => ({
  id,
  hash: id,
  key: `media/${id}/full.webp`,
  thumbKey: null,
  displayKey: null,
  width: side,
  height: side,
  bytes: 1,
  contentType: "image/webp",
});

const LIBRARY_ASSETS: Record<string, ReturnType<typeof libraryAsset>> = {
  [LIB_MAP]: libraryAsset(LIB_MAP, 2048),
  [LIB_HUGE]: libraryAsset(LIB_HUGE, 6000),
};

const gm = { accountId: "gm", role: "GM" as const };
const alice = { accountId: "alice", role: "PLAYER" as const };
const access: Record<string, string[]> = { alice: [ANA] };

function token(id: string, sceneId: string, extra: Partial<IArenaToken> = {}): IArenaToken {
  return {
    id,
    sceneId,
    characterId: null,
    name: "Lobo",
    imageUrl: null,
    imageThumbUrl: null,
    style: "portrait",
    showName: true,
    x: 10,
    y: 10,
    size: 140,
    hidden: false,
    position: 0,
    initiativeBonus: 0,
    ...extra,
  };
}

function build(
  options: {
    active?: string | null;
    unmeasured?: { id: string; mapKey: string }[];
    worldLive?: boolean;
  } = {},
) {
  const sceneList: IArenaScene[] = [
    {
      id: LIVE,
      name: "Ruínas",
      folderId: null,
      mapUrl: null,
      mapThumbUrl: null,
      width: 2000,
      height: 1000,
      mapWidth: null,
      mapHeight: null,
      position: 0,
    },
    {
      id: PREP,
      name: "Taverna",
      folderId: F_ROOT,
      mapUrl: null,
      mapThumbUrl: null,
      width: 2000,
      height: 1000,
      mapWidth: null,
      mapHeight: null,
      position: 1,
    },
  ];
  let active = options.active === undefined ? LIVE : options.active;
  let worldLive = options.worldLive ?? false;
  let tokenList: IArenaToken[] = [
    token(T_ANA, LIVE, { characterId: ANA, name: "Ana" }),
    token(T_BRUNO, LIVE, { characterId: BRUNO, name: "Bruno" }),
    token(T_WOLF, LIVE),
    token(T_HIDDEN, LIVE, { hidden: true, name: "Emboscada" }),
    token(T_PREP, PREP, { characterId: ANA, name: "Ana" }),
  ];
  const empty = { current: null, max: null };
  const sheets: Record<
    string,
    {
      health: { current: number | null; max: number | null };
      sanity: { current: number | null; max: number | null };
    }
  > = {
    [ANA]: { health: { current: 10, max: 20 }, sanity: { current: 5, max: 15 } },
    [BRUNO]: { health: { current: 8, max: 8 }, sanity: empty },
  };
  const npcStatus: Record<string, IArenaTokenStatusRow["status"]> = {
    [T_WOLF]: { health: { current: 12, max: 30 }, sanity: empty },
  };
  const accessState: Record<string, IArenaTokenStatusRow["access"]> = {
    [T_BRUNO]: { public: false, accountIds: ["alice"] },
  };
  const statusRow = (entry: IArenaToken): IArenaTokenStatusRow => ({
    id: entry.id,
    sceneId: entry.sceneId,
    characterId: entry.characterId,
    hidden: entry.hidden,
    status: entry.characterId
      ? (sheets[entry.characterId] ?? { health: empty, sanity: empty })
      : (npcStatus[entry.id] ?? { health: empty, sanity: empty }),
    access: accessState[entry.id] ?? { public: false, accountIds: [] },
  });
  const applyPatch = (id: string, patch: IUpdateArenaTokenRow) => {
    const {
      statusViewerIds,
      statusPublic,
      healthCurrent,
      healthMax,
      sanityCurrent,
      sanityMax,
      ...rest
    } = patch;
    const previous = accessState[id] ?? { public: false, accountIds: [] };
    accessState[id] = {
      public: statusPublic ?? previous.public,
      accountIds: statusViewerIds ?? previous.accountIds,
    };
    const own = npcStatus[id] ?? { health: empty, sanity: empty };
    npcStatus[id] = {
      health:
        healthCurrent === undefined
          ? own.health
          : { current: healthCurrent, max: healthMax ?? null },
      sanity:
        sanityCurrent === undefined
          ? own.sanity
          : { current: sanityCurrent, max: sanityMax ?? null },
    };
    tokenList = tokenList.map((entry) => (entry.id === id ? { ...entry, ...rest } : entry));
    return tokenList.find((entry) => entry.id === id) ?? null;
  };
  const mapKeys: Record<string, string | null> = {};
  const unmeasured: { id: string; mapKey: string }[] = options.unmeasured ?? [];
  const scenes: IArenaSceneModels = {
    list: vi.fn(async () => sceneList),
    findById: vi.fn(async (id) => sceneList.find((scene) => scene.id === id) ?? null),
    create: vi.fn(async (name, folderId) => ({
      id: MISSING,
      name,
      folderId,
      mapUrl: null,
      mapThumbUrl: null,
      width: 1750,
      height: 1750,
      mapWidth: null,
      mapHeight: null,
      position: 2,
    })),
    rename: vi.fn(async (id, name) => {
      const scene = sceneList.find((entry) => entry.id === id);
      return scene ? { ...scene, name } : null;
    }),
    remove: vi.fn(async (id) => {
      if (!sceneList.some((scene) => scene.id === id)) return null;
      tokenList = tokenList.filter((entry) => entry.sceneId !== id);
      return {
        legacyTokenIds: [T_WOLF],
        imageKeys: ["media/map/full.webp", "media/map/full.webp"],
      };
    }),
    setMapKey: vi.fn(async (id, key, size) => {
      const scene = sceneList.find((entry) => entry.id === id);
      if (!scene) return null;
      const previousKey = mapKeys[id] ?? null;
      mapKeys[id] = key;
      const mapped = { mapUrl: `/media/${key}`, mapWidth: size.width, mapHeight: size.height };
      return { scene: { ...scene, ...mapped }, previousKey };
    }),
    setBoard: vi.fn(async (id, request) => {
      const scene = sceneList.find((entry) => entry.id === id);
      return scene ? { ...scene, width: request.width, height: request.height ?? 0 } : null;
    }),
    setMapSize: vi.fn(async (id, size) => {
      const scene = sceneList.find((entry) => entry.id === id);
      return scene ? { ...scene, mapWidth: size.width, mapHeight: size.height } : null;
    }),
    findUnmeasuredMaps: vi.fn(async () => unmeasured),
    findBoards: vi.fn(
      async (ids) =>
        new Map(
          sceneList
            .filter((scene) => ids.includes(scene.id))
            .map((scene) => [scene.id, { width: scene.width, height: scene.height }]),
        ),
    ),
    findActiveSceneId: vi.fn(async () => (worldLive ? null : active)),
    findLiveState: vi.fn(async () => ({ sceneId: active, worldMapLive: worldLive })),
    setActiveScene: vi.fn(async (id) => {
      active = id;
      worldLive = false;
    }),
  };
  const tokens: IArenaTokenModels = {
    listByScene: vi.fn(async (sceneId, { includeHidden }) =>
      tokenList.filter((entry) => entry.sceneId === sceneId && (includeHidden || !entry.hidden)),
    ),
    findById: vi.fn(async (id) => tokenList.find((entry) => entry.id === id) ?? null),
    findManyByIds: vi.fn(async (ids) => tokenList.filter((entry) => ids.includes(entry.id))),
    moveMany: vi.fn(async (moves: IArenaTokenMove[], guard?: IArenaMoveGuard) =>
      moves.flatMap(({ tokenId, x, y }) => {
        const found = tokenList.find((entry) => entry.id === tokenId);
        if (!found || (guard && (found.sceneId !== guard.sceneId || found.hidden))) return [];
        return [{ ...found, x, y }];
      }),
    ),
    create: vi.fn(async (sceneId, input) =>
      token(MISSING, sceneId, { ...input, name: input.name ?? "Ana" }),
    ),
    update: vi.fn(async (id, input) => {
      const found = tokenList.find((entry) => entry.id === id);
      return found ? { ...found, ...input } : null;
    }),
    remove: vi.fn(async (id) => {
      const found = tokenList.find((entry) => entry.id === id);
      if (!found) return null;
      tokenList = tokenList.filter((entry) => entry.id !== id);
      return { id, sceneId: found.sceneId, hidden: found.hidden, imageKey: "media/npc/full.webp" };
    }),
    updateMany: vi.fn(async (patches: { id: string; patch: IUpdateArenaTokenRow }[]) =>
      patches.flatMap(({ id, patch }) => applyPatch(id, patch) ?? []),
    ),
    listStatuses: vi.fn(async (query) => {
      if ("ids" in query)
        return tokenList.filter((entry) => query.ids.includes(entry.id)).map(statusRow);
      if ("characterIds" in query) {
        return tokenList
          .filter(
            (entry) =>
              entry.characterId !== null &&
              query.characterIds.includes(entry.characterId) &&
              entry.sceneId === query.sceneId &&
              !entry.hidden,
          )
          .map(statusRow);
      }
      return tokenList
        .filter(
          (entry) => entry.sceneId === query.sceneId && (query.includeHidden || !entry.hidden),
        )
        .map(statusRow);
    }),
    removeMany: vi.fn(async (ids: string[]) =>
      tokenList
        .filter((entry) => ids.includes(entry.id))
        .map(({ id, sceneId, hidden }) => ({
          id,
          sceneId,
          hidden,
          imageKey: id === T_WOLF ? OWN_IMAGE : null,
        })),
    ),
    listByCharacter: vi.fn(async () => []),
    findManyByCharacter: vi.fn(async (characterId: string) =>
      tokenList.filter((entry) => entry.characterId === characterId),
    ),
    copyMany: vi.fn(async (sceneId: string, copies: { sourceId: string; x: number; y: number }[]) =>
      copies.flatMap(({ sourceId, x, y }, index) => {
        const source = tokenList.find((entry) => entry.id === sourceId);
        if (!source) return [];
        const copy = { ...source, id: `${sourceId}-copy-${index}`, sceneId, x, y };
        tokenList.push(copy);
        return [copy];
      }),
    ),
    setImageKey: vi.fn(async (id, key) => {
      const found = tokenList.find((entry) => entry.id === id);
      return found ? { token: { ...found, imageUrl: `/media/${key}` }, previousKey: "old" } : null;
    }),
  };
  let folderList: IArenaFolder[] = [
    { id: F_ROOT, name: "Campanha", parentId: null, position: 0 },
    { id: F_CHILD, name: "Dungeon", parentId: F_ROOT, position: 0 },
  ];
  const folders: IArenaSceneFolderModels = {
    list: vi.fn(async () => folderList),
    findById: vi.fn(async (id) => folderList.find((folder) => folder.id === id) ?? null),
    create: vi.fn(async (name, parentId) => ({ id: MISSING, name, parentId, position: 0 })),
    rename: vi.fn(async (id, name) => {
      const folder = folderList.find((entry) => entry.id === id);
      return folder ? { ...folder, name } : null;
    }),
    remove: vi.fn(async (id) => {
      const exists = folderList.some((folder) => folder.id === id);
      folderList = folderList.filter((folder) => folder.id !== id);
      return exists;
    }),
    moveFolder: vi.fn(async () => true),
    moveScene: vi.fn(async () => undefined),
  };
  const images: IArenaImageStore = {
    readMapSize: vi.fn(async () => ({ width: 1024, height: 512 })),
    sizeOf: vi.fn((body: Buffer) =>
      body.toString() === "huge" ? { width: 20_000, height: 100 } : { width: 2400, height: 1600 },
    ),
    remove: vi.fn(async () => undefined),
    removeScene: vi.fn(async () => undefined),
    removeToken: vi.fn(async () => undefined),
  };
  const assets = {
    ingest: vi.fn(async (body: Buffer) =>
      body.toString() === "not-an-image"
        ? null
        : { id: "new", key: "media/new/full.webp", width: 2400, height: 1600, existing: false },
    ),
    link: vi.fn(async (id: string) => LIBRARY_ASSETS[id] ?? null),
    release: vi.fn(async () => undefined),
  };
  const characters = {
    exists: vi.fn(async (id) => [ANA, BRUNO].includes(id)),
    findSheetEffects: vi.fn(async (id: string): Promise<ISheetEffects | null> =>
      id === ANA ? { damage: { health: "ember" } } : null,
    ),
    listAccessibleIds: vi.fn(async (accountId) => access[accountId] ?? []),
  };
  const resources: IArenaResourceModels = {
    change: vi.fn<IArenaResourceModels["change"]>(
      async ({ npcIds, characterIds }, resource, change) => {
        const applyTo = (store: Record<string, IArenaTokenStatus>, ids: string[]) =>
          ids.filter((id) => {
            const own = store[id];
            const next = own ? change(own[resource]) : null;
            if (!own || !next) return false;
            store[id] = { ...own, [resource]: next };
            return true;
          });
        return {
          npcIds: applyTo(npcStatus, npcIds),
          sheets: applyTo(sheets, characterIds).map((id) => ({
            character: { id } as ICharacter,
            previousUpdatedAt: "v1",
          })),
        };
      },
    ),
  };
  const turns = {
    findOrder: vi.fn(async (sceneId: string) => ({
      sceneId,
      round: 1,
      currentTokenId: T_HIDDEN,
      entries: [
        { tokenId: T_HIDDEN, initiative: 15 },
        { tokenId: T_ANA, initiative: 12 },
      ],
    })),
    change: vi.fn(
      async (_sceneId: string, _apply: (order: IArenaTurnOrder) => IArenaTurnOrder | null) => null,
    ),
  };
  const controller = createArenaController({
    scenes,
    folders,
    tokens,
    turns,
    resources,
    images,
    assets,
    characters,
    accounts: {
      countPlayersByIds: vi.fn(
        async (ids: string[]) => ids.filter((id) => ["alice", "bob"].includes(id)).length,
      ),
    },
    worlds: {
      findWorld: vi.fn(async () => ({
        live: worldLive,
        activeSceneId: active,
        party: { x: 640, y: 320 },
        fog: emptyFogMask(),
        fogVersion: 3,
      })),
    },
  });
  return {
    controller,
    scenes,
    tokens,
    images,
    folders,
    assets,
    sheets,
    resources,
    npcStatus,
    characters,
    turns,
  };
}

const png = Buffer.from("png-bytes");

describe("arena controller: view", () => {
  it("shows a player the live scene without hidden tokens and with what they control", async () => {
    const { controller } = build();
    const result = await controller.getView(alice, PREP);
    if ("error" in result) throw new Error(result.error);
    expect(result.payload.scene?.id).toBe(LIVE);
    expect(result.payload.tokens.map((entry) => entry.id)).toEqual([T_ANA, T_BRUNO, T_WOLF]);
    expect(result.payload.controllableCharacterIds).toEqual([ANA]);
    expect(result.payload.turnOrder).toEqual({
      sceneId: LIVE,
      round: 1,
      currentTokenId: null,
      entries: [{ tokenId: T_ANA, initiative: 12 }],
    });
  });

  it("lets the GM preview any scene, hidden tokens included", async () => {
    const { controller } = build();
    const live = await controller.getView(gm);
    if ("error" in live) throw new Error(live.error);
    expect(live.payload.tokens).toHaveLength(4);
    expect(live.payload.turnOrder?.currentTokenId).toBe(T_HIDDEN);
    expect(live.payload.turnOrder?.entries).toHaveLength(2);
    const preview = await controller.getView(gm, PREP);
    if ("error" in preview) throw new Error(preview.error);
    expect(preview.payload).toMatchObject({ activeSceneId: LIVE, scene: { id: PREP } });
    expect(await controller.getView(gm, "nope")).toEqual({ error: arenaErrors.sceneNotFound });
    expect(await controller.getView(gm, MISSING)).toEqual({ error: arenaErrors.sceneNotFound });
  });

  it("never sends players a name the GM hid", async () => {
    const { controller, tokens } = build();
    const list = await tokens.listByScene(LIVE, { includeHidden: false });
    vi.mocked(tokens.listByScene).mockResolvedValue(
      list.map((entry) => ({ ...entry, showName: entry.id !== T_WOLF })),
    );
    const nameOf = async (viewer: typeof gm | typeof alice) => {
      const result = await controller.getView(viewer);
      if ("error" in result) throw new Error(result.error);
      return result.payload.tokens.find((entry) => entry.id === T_WOLF)?.name;
    };
    expect(await nameOf(alice)).toBe("Token");
    expect(await nameOf(gm)).toBe(list.find((entry) => entry.id === T_WOLF)?.name);
  });

  it("returns an empty view when no scene is live", async () => {
    const { controller } = build({ active: null });
    const result = await controller.getView(alice);
    if ("error" in result) throw new Error(result.error);
    expect(result.payload).toEqual({
      activeSceneId: null,
      scene: null,
      tokens: [],
      controllableCharacterIds: [ANA],
      statuses: {},
      turnOrder: null,
      worldLive: false,
      world: null,
    });
  });

  it("shows the players the world map in place of the live scene", async () => {
    const { controller } = build({ worldLive: true });
    const result = await controller.getView(alice);
    if ("error" in result) throw new Error(result.error);
    expect(result.payload).toMatchObject({
      activeSceneId: null,
      scene: null,
      tokens: [],
      turnOrder: null,
      worldLive: true,
      world: { party: { x: 640, y: 320 }, fog: encodeFogMask(emptyFogMask()), fogVersion: 3 },
    });
  });

  it("lets the GM preview the world map and still open scenes while it is live", async () => {
    const { controller } = build();
    const preview = await controller.getView(gm, undefined, "1");
    if ("error" in preview) throw new Error(preview.error);
    expect(preview.payload).toMatchObject({ activeSceneId: LIVE, worldLive: false, scene: null });
    expect(preview.payload.world?.fogVersion).toBe(3);

    const live = build({ worldLive: true });
    const scene = await live.controller.getView(gm, PREP);
    if ("error" in scene) throw new Error(scene.error);
    expect(scene.payload).toMatchObject({ activeSceneId: LIVE, worldLive: true, world: null });
    expect(scene.payload.scene?.id).toBe(PREP);
    const world = await live.controller.getView(gm);
    if ("error" in world) throw new Error(world.error);
    expect(world.payload.world).not.toBeNull();
  });

  it("takes the world map off the air when a scene goes live", async () => {
    const { controller, scenes } = build({ worldLive: true });
    await controller.setActiveScene(gm, { sceneId: PREP });
    expect(await scenes.findLiveState()).toEqual({ sceneId: PREP, worldMapLive: false });
    const result = await controller.getView(alice);
    if ("error" in result) throw new Error(result.error);
    expect(result.payload.scene?.id).toBe(PREP);
  });
});

describe("arena controller: movement", () => {
  const one = (tokenId: string, x = 1, y = 1) => ({ moves: [{ tokenId, x, y }] });

  it("lets a player move their own token on the live scene", async () => {
    const { controller, tokens } = build();
    const result = await controller.move(alice, one(T_ANA, 300, 120.5));
    expect(result).toMatchObject({
      payload: { changes: [{ token: { x: 300, y: 120.5 }, audience: "table" }], refused: [] },
    });
    expect(tokens.moveMany).toHaveBeenCalledWith([{ tokenId: T_ANA, x: 300, y: 120.5 }], {
      sceneId: LIVE,
    });
  });

  it("refuses other characters, NPCs, hidden tokens and other scenes for players", async () => {
    const { controller, tokens } = build();
    expect(await controller.move(alice, one(T_BRUNO))).toEqual({ error: arenaErrors.forbidden });
    expect(await controller.move(alice, one(T_WOLF))).toEqual({ error: arenaErrors.forbidden });
    expect(await controller.move(alice, one(T_HIDDEN))).toEqual({
      error: arenaErrors.tokenNotFound,
    });
    expect(await controller.move(alice, one(T_PREP))).toEqual({ error: arenaErrors.tokenNotFound });
    expect(tokens.moveMany).not.toHaveBeenCalled();
  });

  it("moves only the controlled part of a mixed group and reports the rest", async () => {
    const { controller } = build();
    const result = await controller.move(alice, {
      moves: [
        { tokenId: T_ANA, x: 10, y: 10 },
        { tokenId: T_BRUNO, x: 20, y: 20 },
        { tokenId: T_HIDDEN, x: 30, y: 30 },
      ],
    });
    expect(result).toMatchObject({
      payload: { changes: [{ token: { id: T_ANA } }], refused: [T_BRUNO, T_HIDDEN] },
    });
  });

  it("reports a move lost to a race (token hidden after the check)", async () => {
    const { controller, tokens } = build();
    vi.mocked(tokens.moveMany).mockResolvedValueOnce([]);
    expect(await controller.move(alice, one(T_ANA))).toEqual({ error: arenaErrors.tokenNotFound });
  });

  it("lets the GM move anything and keeps hidden moves between GMs", async () => {
    const { controller } = build();
    const result = await controller.move(gm, {
      moves: [
        { tokenId: T_HIDDEN, x: 5, y: 5 },
        { tokenId: T_PREP, x: 5, y: 5 },
        { tokenId: T_WOLF, x: 5, y: 5 },
      ],
    });
    if ("error" in result) throw new Error(result.error);
    const audiences = Object.fromEntries(
      result.payload.changes.map((change) => [change.token.id, change.audience]),
    );
    expect(audiences).toEqual({ [T_HIDDEN]: "gm", [T_PREP]: "gm", [T_WOLF]: "table" });
  });

  it("validates the batch", async () => {
    const { controller } = build();
    expect(await controller.move(gm, one(T_ANA, -1, 0))).toEqual({
      error: arenaErrors.invalidMove,
    });
    expect(await controller.move(gm, { moves: [] })).toEqual({ error: arenaErrors.invalidMove });
    expect(await controller.move(gm, one(MISSING))).toEqual({ error: arenaErrors.tokenNotFound });
  });
});

describe("arena controller: maps for the cache", () => {
  it("gives any account the map URL of every scene, once each", async () => {
    const { controller, scenes } = build();
    const [first] = await scenes.list();
    if (!first) throw new Error("no scene");
    vi.mocked(scenes.list).mockResolvedValueOnce([
      { ...first, mapUrl: "/media/a/full.webp" },
      { ...first, id: PREP, mapUrl: "/media/a/full.webp" },
      { ...first, id: MISSING, mapUrl: null },
    ]);
    expect(await controller.listMapUrls(alice)).toEqual({
      message: "Mapas carregados",
      payload: ["/media/a/full.webp"],
    });
  });

  it("lists the map of the live scene first and then its folder, the most likely next ones", async () => {
    const { controller, scenes } = build({ active: PREP });
    const [first] = await scenes.list();
    if (!first) throw new Error("no scene");
    vi.mocked(scenes.list).mockResolvedValueOnce([
      { ...first, id: LIVE, folderId: null, mapUrl: "/media/a/full.webp" },
      { ...first, id: "other", folderId: "f1", mapUrl: "/media/c/full.webp" },
      { ...first, id: PREP, folderId: "f1", mapUrl: "/media/b/full.webp" },
    ]);
    expect(await controller.listMapUrls(alice)).toEqual({
      message: "Mapas carregados",
      payload: ["/media/b/full.webp", "/media/c/full.webp", "/media/a/full.webp"],
    });
  });
});

describe("arena controller: GM tools", () => {
  it("keeps every management action for the GM", async () => {
    const { controller } = build();
    expect(await controller.listScenes(alice)).toEqual({ error: arenaErrors.gmOnly });
    expect(await controller.createScene(alice, { name: "x" })).toEqual({
      error: arenaErrors.gmOnly,
    });
    expect(await controller.setActiveScene(alice, { sceneId: PREP })).toEqual({
      error: arenaErrors.gmOnly,
    });
    expect(await controller.createToken(alice, LIVE, { name: "Lobo" })).toEqual({
      error: arenaErrors.gmOnly,
    });
    expect(await controller.deleteToken(alice, T_WOLF)).toEqual({ error: arenaErrors.forbidden });
  });

  it("creates and renames scenes with valid names", async () => {
    const { controller } = build();
    expect(await controller.createScene(gm, { name: "  " })).toEqual({
      error: arenaErrors.invalidName,
    });
    expect(await controller.createScene(gm, { name: "Floresta" })).toMatchObject({
      payload: { name: "Floresta" },
    });
    expect(await controller.renameScene(gm, PREP, { name: "Porão" })).toMatchObject({
      payload: { scene: { name: "Porão" }, audience: "gm" },
    });
    expect(await controller.renameScene(gm, MISSING, { name: "x" })).toEqual({
      error: arenaErrors.sceneNotFound,
    });
  });

  it("switches the live scene only to existing scenes", async () => {
    const { controller, scenes } = build();
    expect(await controller.setActiveScene(gm, { sceneId: MISSING })).toEqual({
      error: arenaErrors.sceneNotFound,
    });
    expect(await controller.setActiveScene(gm, { sceneId: PREP })).toMatchObject({
      payload: { activeSceneId: PREP },
    });
    expect(await controller.setActiveScene(gm, { sceneId: null })).toMatchObject({
      payload: { activeSceneId: null },
    });
    expect(scenes.setActiveScene).toHaveBeenLastCalledWith(null);
  });

  it("deletes a scene with its media", async () => {
    const { controller, images, assets } = build();
    expect(await controller.deleteScene(gm, LIVE)).toEqual({
      message: "Cena excluída",
      payload: { sceneId: LIVE, audience: "table" },
    });
    expect(images.removeScene).toHaveBeenCalledWith(LIVE);
    expect(images.removeToken).toHaveBeenCalledTimes(1);
    expect(assets.release).toHaveBeenCalledTimes(1);
    expect(assets.release).toHaveBeenCalledWith("media/map/full.webp");
  });

  it("stores a map, replaces the old one and refuses non images", async () => {
    const { controller, assets } = build();
    expect(await controller.setSceneMap(gm, LIVE, { file: undefined })).toEqual({
      error: arenaErrors.imageMissing,
    });
    expect(await controller.setSceneMap(gm, LIVE, { file: Buffer.from("not-an-image") })).toEqual({
      error: arenaErrors.imageInvalid,
    });
    await controller.setSceneMap(gm, LIVE, { file: png });
    const second = await controller.setSceneMap(gm, LIVE, { file: png });
    expect(second).toMatchObject({ payload: { audience: "table" } });
    expect(assets.release).not.toHaveBeenCalledWith("media/new/full.webp");
  });

  it("refuses oversized maps before storing them", async () => {
    const { controller, assets } = build();
    const huge = Buffer.alloc(ARENA_MAP_MAX_BYTES + 1);
    expect(await controller.setSceneMap(gm, LIVE, { file: huge })).toEqual({
      error: arenaErrors.mapTooLarge,
    });
    expect(assets.ingest).not.toHaveBeenCalled();
  });

  it("creates character and NPC tokens", async () => {
    const { controller, tokens } = build();
    expect(await controller.createToken(gm, LIVE, {})).toEqual({
      error: arenaErrors.invalidToken,
    });
    expect(await controller.createToken(gm, LIVE, { characterId: MISSING })).toEqual({
      error: arenaErrors.characterNotFound,
    });
    await controller.createToken(gm, LIVE, { characterId: ANA, name: "Ignorado" });
    expect(tokens.create).toHaveBeenLastCalledWith(
      LIVE,
      expect.objectContaining({ name: null }),
      undefined,
    );
    const npc = await controller.createToken(gm, PREP, { name: "Lobo", hidden: true });
    expect(npc).toMatchObject({ payload: { audience: "gm" } });
  });

  it("removes the own image only from NPC tokens", async () => {
    const { controller, tokens } = build();
    expect(await controller.removeTokenImage(alice, T_WOLF)).toEqual({ error: arenaErrors.gmOnly });
    expect(await controller.removeTokenImage(gm, T_ANA)).toEqual({ error: arenaErrors.npcOnly });
    expect(await controller.removeTokenImage(gm, T_WOLF)).toMatchObject({
      payload: { token: { id: T_WOLF } },
    });
    expect(tokens.setImageKey).toHaveBeenLastCalledWith(T_WOLF, null);
  });

  it("hides the name of any token on the map", async () => {
    const { controller, tokens } = build();
    await controller.updateToken(gm, T_ANA, { showName: false });
    expect(tokens.updateMany).toHaveBeenLastCalledWith([{ id: T_ANA, patch: { showName: false } }]);
  });

  it("lets a player place tokens of their own sheets on the live scene only, always visible", async () => {
    const { controller, tokens } = build();
    expect(await controller.createToken(alice, LIVE, { name: "Lobo" })).toEqual({
      error: arenaErrors.gmOnly,
    });
    expect(await controller.createToken(alice, LIVE, { characterId: BRUNO })).toEqual({
      error: arenaErrors.ownSheetsOnly,
    });
    expect(await controller.createToken(alice, PREP, { characterId: ANA })).toEqual({
      error: arenaErrors.sceneNotFound,
    });
    const placed = await controller.createToken(alice, LIVE, { characterId: ANA, hidden: true });
    expect(placed).toMatchObject({ payload: { audience: "table" } });
    expect(tokens.create).toHaveBeenLastCalledWith(
      LIVE,
      expect.objectContaining({ characterId: ANA, hidden: false }),
      ARENA_PLAYER_TOKENS_PER_SHEET,
    );
    vi.mocked(tokens.create).mockResolvedValueOnce(null);
    expect(await controller.createToken(alice, LIVE, { characterId: ANA })).toEqual({
      error: arenaErrors.tooManyTokens,
    });
  });

  it("lets a player remove only visible tokens they control on the live scene", async () => {
    const { controller, tokens } = build();
    expect(await controller.deleteTokens(alice, { ids: [T_ANA, T_WOLF] })).toEqual({
      error: arenaErrors.forbidden,
    });
    expect(await controller.deleteToken(alice, T_HIDDEN)).toEqual({
      error: arenaErrors.tokenNotFound,
    });
    expect(tokens.removeMany).not.toHaveBeenCalled();
    expect(await controller.deleteToken(alice, T_ANA)).toMatchObject({
      payload: { event: { id: T_ANA } },
    });
    expect(await controller.deleteTokens(alice, { ids: [T_ANA] })).toEqual({
      error: arenaErrors.tokenNotFound,
    });
  });

  it("keeps the figure style only on NPC tokens", async () => {
    const { controller, tokens } = build();
    await controller.createToken(gm, LIVE, { characterId: ANA, style: "figure" });
    expect(tokens.create).toHaveBeenLastCalledWith(
      LIVE,
      expect.objectContaining({ tokenStyle: "portrait" }),
      undefined,
    );
    await controller.createToken(gm, LIVE, { name: "Ogro", style: "figure" });
    expect(tokens.create).toHaveBeenLastCalledWith(
      LIVE,
      expect.objectContaining({ tokenStyle: "figure" }),
      undefined,
    );
    await controller.updateToken(gm, T_WOLF, { style: "figure" });
    expect(tokens.updateMany).toHaveBeenLastCalledWith([
      { id: T_WOLF, patch: { tokenStyle: "figure" } },
    ]);
    await controller.updateToken(gm, T_WOLF, { initiativeBonus: 3 });
    expect(tokens.updateMany).toHaveBeenLastCalledWith([
      { id: T_WOLF, patch: { initiativeBonus: 3 } },
    ]);
    await controller.updateToken(gm, T_ANA, { initiativeBonus: 3, showName: false });
    expect(tokens.updateMany).toHaveBeenLastCalledWith([{ id: T_ANA, patch: { showName: false } }]);
    expect(await controller.updateToken(gm, T_ANA, { style: "figure" })).toMatchObject({
      error: expect.any(String),
    });
  });

  it("pastes copies of tokens from any scene, kept inside the board", async () => {
    const { controller, tokens } = build();
    expect(
      await controller.copyTokens(alice, LIVE, { tokens: [{ sourceId: T_WOLF, x: 1, y: 1 }] }),
    ).toEqual({ error: arenaErrors.gmOnly });
    expect(await controller.copyTokens(gm, LIVE, { tokens: [] })).toEqual({
      error: arenaErrors.invalidToken,
    });
    expect(
      await controller.copyTokens(gm, MISSING, { tokens: [{ sourceId: T_WOLF, x: 1, y: 1 }] }),
    ).toEqual({ error: arenaErrors.sceneNotFound });
    expect(
      await controller.copyTokens(gm, LIVE, { tokens: [{ sourceId: MISSING, x: 1, y: 1 }] }),
    ).toEqual({ error: arenaErrors.tokenNotFound });
    const pasted = await controller.copyTokens(gm, PREP, {
      tokens: [
        { sourceId: T_WOLF, x: 50, y: 60 },
        { sourceId: T_ANA, x: 19_000, y: 70 },
      ],
    });
    const copies = vi.mocked(tokens.copyMany).mock.lastCall?.[1] ?? [];
    expect(copies[1]?.x).toBeLessThan(19_000);
    expect(pasted).toMatchObject({
      payload: [
        { token: { sceneId: PREP, x: 50, y: 60 }, audience: "gm" },
        { token: { sceneId: PREP }, audience: "gm" },
      ],
    });
  });

  it("reports the previous audience when a token is hidden", async () => {
    const { controller } = build();
    expect(await controller.updateToken(gm, T_WOLF, { hidden: true })).toMatchObject({
      payload: { audience: "gm", previousAudience: "table", token: { hidden: true } },
    });
    expect(await controller.updateToken(gm, T_WOLF, {})).toEqual({
      error: arenaErrors.invalidToken,
    });
  });

  it("only renames NPC tokens", async () => {
    const { controller, tokens } = build();
    await controller.updateToken(gm, T_ANA, { name: "Outra", size: 200 });
    expect(tokens.updateMany).toHaveBeenLastCalledWith([{ id: T_ANA, patch: { size: 200 } }]);
    expect(await controller.updateToken(gm, T_ANA, { name: "Outra" })).toEqual({
      error: arenaErrors.characterName,
    });
    await controller.updateToken(gm, T_WOLF, { name: "Lobo Alfa" });
    expect(tokens.updateMany).toHaveBeenLastCalledWith([
      { id: T_WOLF, patch: { name: "Lobo Alfa" } },
    ]);
  });

  it("removes tokens and tells only who saw them", async () => {
    const { controller } = build();
    expect(await controller.deleteToken(gm, T_HIDDEN)).toMatchObject({
      payload: { event: { id: T_HIDDEN, sceneId: LIVE }, audience: "gm" },
    });
    expect(await controller.deleteToken(gm, T_WOLF)).toMatchObject({
      payload: { audience: "table" },
    });
    expect(await controller.deleteToken(gm, T_WOLF)).toEqual({ error: arenaErrors.tokenNotFound });
  });

  it("passes the turn on before removing the token whose turn it is", async () => {
    const { controller, turns } = build();
    await controller.deleteToken(gm, T_WOLF);
    expect(turns.change).not.toHaveBeenCalled();
    await controller.deleteTokens(gm, { ids: [T_HIDDEN] });
    expect(turns.change).toHaveBeenCalledTimes(1);
    const [sceneId, apply] = turns.change.mock.calls[0] ?? [];
    expect(sceneId).toBe(LIVE);
    const order = {
      sceneId: LIVE,
      round: 1,
      currentTokenId: T_HIDDEN,
      entries: [
        { tokenId: T_HIDDEN, initiative: 15 },
        { tokenId: T_ANA, initiative: 12 },
      ],
    };
    expect(apply?.(order)).toMatchObject({ currentTokenId: T_ANA, entries: [order.entries[1]] });
    expect(apply?.({ ...order, currentTokenId: T_ANA })).toBeNull();
  });

  it("gives own images only to NPC tokens", async () => {
    const { controller, assets } = build();
    expect(await controller.setTokenImage(gm, T_ANA, { file: png })).toEqual({
      error: arenaErrors.npcOnly,
    });
    expect(await controller.setTokenImage(gm, T_WOLF, { file: png })).toMatchObject({
      payload: { token: { imageUrl: "/media/media/new/full.webp" } },
    });
    expect(assets.release).toHaveBeenCalledWith("old");
  });

  it("points maps and NPC images to library images that fit", async () => {
    const { controller, scenes, assets } = build();
    expect(await controller.setSceneMapFromAsset(alice, LIVE, { assetId: LIB_MAP })).toEqual({
      error: arenaErrors.gmOnly,
    });
    expect(await controller.setSceneMapFromAsset(gm, LIVE, { assetId: LIB_MAP })).toMatchObject({
      payload: { audience: "table" },
    });
    expect(scenes.setMapKey).toHaveBeenLastCalledWith(LIVE, `media/${LIB_MAP}/full.webp`, {
      width: 2048,
      height: 2048,
    });
    expect(await controller.setSceneMapFromAsset(gm, LIVE, { assetId: MISSING })).toEqual({
      error: arenaErrors.imageNotFound,
    });
    expect(await controller.setTokenImageFromAsset(gm, T_ANA, { assetId: LIB_MAP })).toEqual({
      error: arenaErrors.npcOnly,
    });
    expect(await controller.setTokenImageFromAsset(gm, T_WOLF, { assetId: LIB_HUGE })).toEqual({
      error: arenaErrors.tokenImageTooBig,
    });
    expect(await controller.setTokenImageFromAsset(gm, T_WOLF, { assetId: LIB_MAP })).toMatchObject(
      { message: "Imagem salva" },
    );
    expect(assets.ingest).not.toHaveBeenCalled();
  });
});

describe("arena controller: batch edits", () => {
  it("keeps batch edits for the GM and validates them", async () => {
    const { controller } = build();
    expect(await controller.updateTokens(alice, { updates: [{ id: T_ANA, size: 200 }] })).toEqual({
      error: arenaErrors.gmOnly,
    });
    expect(await controller.deleteTokens(alice, { ids: [T_WOLF] })).toEqual({
      error: arenaErrors.forbidden,
    });
    expect(await controller.updateTokens(gm, { updates: [{ id: T_ANA }] })).toEqual({
      error: arenaErrors.invalidToken,
    });
    expect(await controller.updateTokens(gm, { updates: [{ id: T_ANA, size: 10 }] })).toEqual({
      error: arenaErrors.invalidToken,
    });
    expect(await controller.updateTokens(gm, { updates: [{ id: T_ANA, name: "Outra" }] })).toEqual({
      error: arenaErrors.characterName,
    });
    expect(await controller.deleteTokens(gm, { ids: [] })).toEqual({
      error: arenaErrors.invalidToken,
    });
  });

  it("resizes and hides several tokens, reporting who stops seeing them", async () => {
    const { controller, tokens } = build();
    const result = await controller.updateTokens(gm, {
      updates: [
        { id: T_ANA, size: 200, name: "Ignorado" },
        { id: T_WOLF, hidden: true },
        { id: MISSING, size: 100 },
      ],
    });
    expect(tokens.updateMany).toHaveBeenCalledWith([
      { id: T_ANA, patch: { size: 200 } },
      { id: T_WOLF, patch: { hidden: true } },
    ]);
    expect(result).toMatchObject({
      payload: [
        { token: { id: T_ANA, size: 200 }, audience: "table", previousAudience: "table" },
        { token: { id: T_WOLF, hidden: true }, audience: "gm", previousAudience: "table" },
      ],
    });
  });

  it("removes several tokens with their media and tells only who saw each", async () => {
    const { controller, images } = build();
    const result = await controller.deleteTokens(gm, { ids: [T_WOLF, T_HIDDEN, MISSING] });
    expect(result).toMatchObject({
      payload: [
        { event: { id: T_WOLF, sceneId: LIVE }, audience: "table" },
        { event: { id: T_HIDDEN, sceneId: LIVE }, audience: "gm" },
      ],
    });
    expect(vi.mocked(images.removeToken).mock.calls).toEqual([[T_WOLF]]);
    expect(await controller.deleteTokens(gm, { ids: [MISSING] })).toEqual({
      error: arenaErrors.tokenNotFound,
    });
  });
});

describe("arena controller: scene library", () => {
  it("keeps the library for the GM", async () => {
    const { controller } = build();
    expect(await controller.listLibrary(alice)).toEqual({ error: arenaErrors.gmOnly });
    expect(await controller.createFolder(alice, { name: "x" })).toEqual({
      error: arenaErrors.gmOnly,
    });
    expect(await controller.moveLibraryItem(alice, {})).toEqual({ error: arenaErrors.gmOnly });
    const library = await controller.listLibrary(gm);
    expect(library).toMatchObject({ payload: { scenes: [{ id: LIVE }, { id: PREP }] } });
  });

  it("creates scenes and folders only inside existing folders", async () => {
    const { controller, scenes } = build();
    expect(await controller.createScene(gm, { name: "Cripta", folderId: MISSING })).toEqual({
      error: arenaErrors.folderNotFound,
    });
    await controller.createScene(gm, { name: "Cripta", folderId: F_CHILD });
    expect(scenes.create).toHaveBeenLastCalledWith("Cripta", F_CHILD);
    expect(await controller.createFolder(gm, { name: "Sub", parentId: MISSING })).toEqual({
      error: arenaErrors.folderNotFound,
    });
    expect(await controller.createFolder(gm, { name: "Sub", parentId: F_ROOT })).toMatchObject({
      payload: { name: "Sub", parentId: F_ROOT },
    });
  });

  it("renames and deletes folders", async () => {
    const { controller } = build();
    expect(await controller.renameFolder(gm, F_ROOT, { name: "Arco 1" })).toMatchObject({
      payload: { name: "Arco 1" },
    });
    expect(await controller.renameFolder(gm, MISSING, { name: "x" })).toEqual({
      error: arenaErrors.folderNotFound,
    });
    expect(await controller.deleteFolder(gm, F_CHILD)).toEqual({
      message: "Pasta excluída",
      payload: { id: F_CHILD },
    });
    expect(await controller.deleteFolder(gm, F_CHILD)).toEqual({
      error: arenaErrors.folderNotFound,
    });
  });

  it("moves scenes and folders, refusing a folder into itself", async () => {
    const { controller, folders } = build();
    expect(
      await controller.moveLibraryItem(gm, {
        kind: "scene",
        id: LIVE,
        parentId: F_CHILD,
        index: 0,
      }),
    ).toEqual({ message: "Item movido", payload: null });
    expect(folders.moveScene).toHaveBeenCalledWith(LIVE, F_CHILD, 0);
    expect(
      await controller.moveLibraryItem(gm, {
        kind: "folder",
        id: F_ROOT,
        parentId: F_CHILD,
        index: 0,
      }),
    ).toEqual({ error: arenaErrors.invalidFolderMove });
    expect(
      await controller.moveLibraryItem(gm, {
        kind: "scene",
        id: MISSING,
        parentId: null,
        index: 0,
      }),
    ).toEqual({ error: arenaErrors.sceneNotFound });
    expect(
      await controller.moveLibraryItem(gm, {
        kind: "folder",
        id: F_CHILD,
        parentId: null,
        index: 1,
      }),
    ).toEqual({ message: "Item movido", payload: null });
  });

  it("refuses a folder move that became a cycle meanwhile", async () => {
    const { controller, folders } = build();
    vi.mocked(folders.moveFolder).mockResolvedValueOnce(false);
    expect(
      await controller.moveLibraryItem(gm, {
        kind: "folder",
        id: F_ROOT,
        parentId: null,
        index: 0,
      }),
    ).toEqual({ error: arenaErrors.invalidFolderMove });
  });

  it("hides the GM folder of the live scene from players", async () => {
    const { controller, scenes } = build();
    vi.mocked(scenes.findById).mockResolvedValueOnce({
      id: LIVE,
      name: "Ruínas",
      folderId: F_ROOT,
      mapUrl: null,
      mapThumbUrl: null,
      width: 2000,
      height: 1000,
      mapWidth: null,
      mapHeight: null,
      position: 0,
    });
    expect(await controller.getView(alice)).toMatchObject({
      payload: { scene: { folderId: null } },
    });
  });

  it("refuses token images too big for the table GPUs", async () => {
    const { controller } = build();
    expect(await controller.setTokenImage(gm, T_WOLF, { file: Buffer.from("huge") })).toEqual({
      error: arenaErrors.tokenImageTooBig,
    });
  });

  it("refuses maps too big for the table GPUs", async () => {
    const { controller, assets } = build();
    expect(await controller.setSceneMap(gm, LIVE, { file: Buffer.from("huge") })).toEqual({
      error: arenaErrors.mapTooBig,
    });
    expect(assets.ingest).not.toHaveBeenCalled();
  });
});

describe("arena controller: image assets", () => {
  it("lets go of the NPC image when its token is removed", async () => {
    const { controller, assets } = build();
    await controller.deleteToken(gm, T_WOLF);
    expect(assets.release).toHaveBeenCalledWith("media/npc/full.webp");
  });
});

describe("arena controller: board size", () => {
  it("keeps resizing the board for the GM and validates the size", async () => {
    const { controller, scenes } = build();
    expect(await controller.setSceneBoard(alice, LIVE, { width: 1400 })).toEqual({
      error: arenaErrors.gmOnly,
    });
    expect(await controller.setSceneBoard(gm, "x", { width: 1400 })).toEqual({
      error: arenaErrors.sceneNotFound,
    });
    expect(await controller.setSceneBoard(gm, LIVE, { width: 10 })).toEqual({
      error: arenaErrors.invalidBoard,
    });
    expect(await controller.setSceneBoard(gm, LIVE, { width: 50_000 })).toEqual({
      error: arenaErrors.invalidBoard,
    });
    expect(await controller.setSceneBoard(gm, MISSING, { width: 1400 })).toEqual({
      error: arenaErrors.sceneNotFound,
    });
    expect(scenes.setBoard).toHaveBeenCalledTimes(1);
  });

  it("saves the board and tells who sees the scene", async () => {
    const { controller, scenes } = build();
    const result = await controller.setSceneBoard(gm, PREP, { width: 1400, height: 700 });
    expect(result).toMatchObject({ payload: { scene: { id: PREP, width: 1400 }, audience: "gm" } });
    expect(scenes.setBoard).toHaveBeenCalledWith(PREP, { width: 1400, height: 700 });
  });

  it("stores the natural size of a new map", async () => {
    const { controller, scenes } = build();
    await controller.setSceneMap(gm, LIVE, { file: png });
    expect(scenes.setMapKey).toHaveBeenCalledWith(LIVE, "media/new/full.webp", {
      width: 2400,
      height: 1600,
    });
  });

  it("stops looking for old maps once a pass found none", async () => {
    const { controller, scenes } = build();
    await controller.listLibrary(gm);
    await controller.listLibrary(gm);
    await controller.getView(gm);
    expect(scenes.findUnmeasuredMaps).toHaveBeenCalledTimes(1);
  });

  it("measures old maps once when loading the Arena", async () => {
    const { controller, scenes, images } = build({
      unmeasured: [{ id: PREP, mapKey: "arena/maps/old.png" }],
    });
    await controller.listLibrary(gm);
    expect(images.readMapSize).toHaveBeenCalledWith("arena/maps/old.png");
    expect(scenes.setMapSize).toHaveBeenCalledWith(PREP, { width: 1024, height: 512 });
  });

  it("does not download again a map it could not measure", async () => {
    const { controller, images } = build({
      unmeasured: [{ id: PREP, mapKey: "arena/maps/gone.png" }],
    });
    vi.mocked(images.readMapSize).mockResolvedValue(null);
    await Promise.all([controller.listLibrary(gm), controller.getView(gm)]);
    await controller.getView(alice);
    expect(images.readMapSize).toHaveBeenCalledTimes(1);
  });

  it("keeps moved and new tokens inside the board", async () => {
    const { controller, tokens } = build();
    await controller.move(gm, { moves: [{ tokenId: T_WOLF, x: 5000, y: 120 }] });
    expect(tokens.moveMany).toHaveBeenCalledWith([{ tokenId: T_WOLF, x: 2000, y: 120 }], undefined);
    await controller.createToken(gm, LIVE, { name: "Lobo", x: 9000, y: 9000 });
    expect(tokens.create).toHaveBeenCalledWith(
      LIVE,
      expect.objectContaining({ x: 2000, y: 1000 }),
      undefined,
    );
  });
});

describe("arena controller: token status", () => {
  it("gives each viewer only the statuses they may see", async () => {
    const { controller } = build();
    const player = await controller.getView(alice);
    if ("error" in player) throw new Error(player.error);
    expect(Object.keys(player.payload.statuses).sort()).toEqual([T_ANA, T_BRUNO].sort());
    expect(player.payload.statusAccess).toBeUndefined();
    const master = await controller.getView(gm);
    if ("error" in master) throw new Error(master.error);
    expect(Object.keys(master.payload.statuses)).toHaveLength(4);
    expect(master.payload.statusAccess?.[T_BRUNO]).toEqual({
      public: false,
      accountIds: ["alice"],
    });
  });

  it("stores own status only on NPC tokens and validates the viewers", async () => {
    const { controller } = build();
    const health = { current: 3, max: 9 };
    expect(await controller.updateToken(gm, T_ANA, { status: { health } })).toEqual({
      error: arenaErrors.characterStatus,
    });
    expect(
      await controller.updateTokens(gm, { updates: [{ id: T_ANA, status: { health } }] }),
    ).toEqual({ error: arenaErrors.characterStatus });
    expect(await controller.updateToken(gm, T_WOLF, { statusViewerIds: [MISSING] })).toEqual({
      error: arenaErrors.invalidViewers,
    });
    expect(await controller.updateToken(alice, T_WOLF, { statusPublic: true })).toEqual({
      error: arenaErrors.gmOnly,
    });
    const result = await controller.updateToken(gm, T_WOLF, { status: { health } });
    expect(result).toMatchObject({
      payload: { status: { tokenId: T_WOLF, table: true, status: { health } } },
    });
  });

  it("reports who lost the permission", async () => {
    const { controller } = build();
    await controller.updateToken(gm, T_WOLF, { statusPublic: true });
    const result = await controller.updateTokens(gm, {
      updates: [
        { id: T_BRUNO, statusViewerIds: [] },
        { id: T_WOLF, statusPublic: false },
      ],
    });
    expect(result).toMatchObject({
      payload: [
        { status: { tokenId: T_BRUNO, revokedAccountIds: ["alice"], revokedPublic: false } },
        { status: { tokenId: T_WOLF, revokedAccountIds: [], revokedPublic: true } },
      ],
    });
  });

  it("delivers a status only when the edit touches it", async () => {
    const { controller } = build();
    const result = await controller.updateToken(gm, T_WOLF, { size: 200 });
    if ("error" in result) throw new Error(result.error);
    expect(result.payload.status).toBeUndefined();
  });
});

describe("arena controller: apply change", () => {
  const change = (tokenIds: string[], extra: object = {}) => ({
    tokenIds,
    kind: "damage",
    resource: "health",
    amount: 5,
    ...extra,
  });

  it("lets a player damage any visible token, sheets included", async () => {
    const { controller, sheets, npcStatus } = build();
    const result = await controller.applyChange(alice, change([T_WOLF, T_BRUNO]));
    if ("error" in result) throw new Error(result.error);
    expect(result.payload.result).toEqual({ applied: [T_WOLF, T_BRUNO], refused: [] });
    expect(npcStatus[T_WOLF]?.health.current).toBe(7);
    expect(sheets[BRUNO]?.health.current).toBe(3);
    expect(result.payload.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tokenId: T_WOLF, amount: 5, audience: "table" }),
        expect.objectContaining({ tokenId: T_BRUNO, amount: 5, audience: "table" }),
      ]),
    );
    expect(result.payload.statuses?.map((entry) => entry.tokenId)).toEqual([T_WOLF]);
  });

  it("refuses hidden tokens and other scenes for players, not for the GM", async () => {
    const { controller } = build();
    expect(await controller.applyChange(alice, change([T_HIDDEN]))).toEqual({
      error: arenaErrors.tokenNotFound,
    });
    expect(await controller.applyChange(alice, change([T_PREP]))).toEqual({
      error: arenaErrors.tokenNotFound,
    });
    expect(await controller.applyChange(gm, change([T_PREP]))).toMatchObject({
      payload: { result: { applied: [T_PREP] } },
    });
  });

  it("changes a sheet once even with several of its tokens", async () => {
    const { controller, sheets } = build();
    await controller.applyChange(gm, change([T_ANA, T_PREP], { kind: "heal", amount: 4 }));
    expect(sheets[ANA]?.health.current).toBe(14);
  });

  it("stops at zero, at the maximum and refuses undefined resources", async () => {
    const { controller, sheets } = build();
    await controller.applyChange(gm, change([T_BRUNO], { amount: 50 }));
    expect(sheets[BRUNO]?.health.current).toBe(0);
    await controller.applyChange(gm, change([T_BRUNO], { kind: "heal", amount: 50 }));
    expect(sheets[BRUNO]?.health.current).toBe(8);
    expect(await controller.applyChange(gm, change([T_BRUNO], { resource: "sanity" }))).toEqual({
      error: arenaErrors.noSanity,
    });
    expect(await controller.applyChange(gm, change([T_WOLF], { amount: 0 }))).toEqual({
      error: arenaErrors.invalidChange,
    });
  });

  it("lets a player attack only with a token they control on the same scene", async () => {
    const { controller } = build();
    expect(
      await controller.applyChange(alice, change([T_WOLF], { attackerTokenId: T_BRUNO })),
    ).toEqual({ error: arenaErrors.invalidAttacker });
    expect(
      await controller.applyChange(alice, change([T_WOLF], { attackerTokenId: T_HIDDEN })),
    ).toEqual({ error: arenaErrors.invalidAttacker });
    const result = await controller.applyChange(
      alice,
      change([T_WOLF], { attackerTokenId: T_ANA }),
    );
    expect(result).toMatchObject({
      payload: { effects: [{ tokenId: T_WOLF, attackerTokenId: T_ANA }] },
    });
    expect(await controller.applyChange(gm, change([T_PREP], { attackerTokenId: T_WOLF }))).toEqual(
      { error: arenaErrors.invalidAttacker },
    );
  });

  it("passes the chosen animation to everyone", async () => {
    const { controller } = build();
    const result = await controller.applyChange(alice, change([T_WOLF], { effect: "clarity" }));
    if ("error" in result) throw new Error(result.error);
    expect(result.payload.effects[0]?.effect).toBe("clarity");
    expect(await controller.applyChange(alice, change([T_WOLF], { effect: "nope" }))).toEqual({
      error: arenaErrors.invalidChange,
    });
  });

  it("plays the attacking sheet's animation on Automático, never over a chosen one", async () => {
    const { controller } = build();
    const fromSheet = await controller.applyChange(
      alice,
      change([T_WOLF], { attackerTokenId: T_ANA }),
    );
    if ("error" in fromSheet) throw new Error(fromSheet.error);
    expect(fromSheet.payload.effects[0]?.effect).toBe("ember");
    const chosen = await controller.applyChange(
      alice,
      change([T_WOLF], { attackerTokenId: T_ANA, effect: "clarity" }),
    );
    if ("error" in chosen) throw new Error(chosen.error);
    expect(chosen.payload.effects[0]?.effect).toBe("clarity");
    const withoutAttacker = await controller.applyChange(alice, change([T_WOLF]));
    if ("error" in withoutAttacker) throw new Error(withoutAttacker.error);
    expect(withoutAttacker.payload.effects[0]?.effect).toBeUndefined();
  });

  it("keeps a hidden attacking sheet's animation from the table and survives an unreadable sheet", async () => {
    const { controller, characters } = build();
    await controller.updateToken(gm, T_ANA, { hidden: true });
    const hidden = await controller.applyChange(gm, change([T_WOLF], { attackerTokenId: T_ANA }));
    if ("error" in hidden) throw new Error(hidden.error);
    expect(hidden.payload.effects[0]?.effect).toBeUndefined();
    await controller.updateToken(gm, T_ANA, { hidden: false });
    characters.findSheetEffects.mockResolvedValueOnce(null);
    const unreadable = await controller.applyChange(
      gm,
      change([T_WOLF], { attackerTokenId: T_ANA }),
    );
    if ("error" in unreadable) throw new Error(unreadable.error);
    expect(unreadable.payload.effects[0]?.effect).toBeUndefined();
  });

  it("falls back to the default animation without a sheet preference", async () => {
    const { controller, characters } = build();
    const npc = await controller.applyChange(gm, change([T_ANA], { attackerTokenId: T_WOLF }));
    if ("error" in npc) throw new Error(npc.error);
    expect(npc.payload.effects[0]?.effect).toBeUndefined();
    expect(characters.findSheetEffects).not.toHaveBeenCalled();
    const missing = await controller.applyChange(gm, change([T_ANA], { attackerTokenId: T_BRUNO }));
    if ("error" in missing) throw new Error(missing.error);
    expect(missing.payload.effects[0]?.effect).toBeUndefined();
    const other = await controller.applyChange(
      alice,
      change([T_WOLF], { attackerTokenId: T_ANA, kind: "heal" }),
    );
    if ("error" in other) throw new Error(other.error);
    expect(other.payload.effects[0]?.effect).toBe("ember");
  });

  it("hides a hidden attacker from the table", async () => {
    const { controller } = build();
    const result = await controller.applyChange(
      gm,
      change([T_WOLF], { attackerTokenId: T_HIDDEN }),
    );
    if ("error" in result) throw new Error(result.error);
    expect(result.payload.effects[0]?.attackerTokenId).toBeUndefined();
  });

  it("tells who sees a character only through token permissions", async () => {
    const { controller } = build();
    expect(await controller.characterStatusDeliveries([BRUNO, ANA])).toEqual([
      {
        characterId: BRUNO,
        status: { health: { current: 8, max: 8 }, sanity: { current: null, max: null } },
        public: false,
        accountIds: ["alice"],
      },
    ]);
    expect(await controller.characterStatusDeliveries([])).toEqual([]);
  });

  it("does not report an error after the change is stored, so nobody applies it twice", async () => {
    const { controller, tokens, resources } = build();
    vi.mocked(tokens.listStatuses).mockRejectedValue(new Error("down"));
    expect(await controller.applyChange(gm, change([T_WOLF]))).toMatchObject({
      payload: { result: { applied: [T_WOLF] }, statuses: null },
    });
    expect(resources.change).toHaveBeenCalledTimes(1);
  });

  it("gives the tokens of a character in every scene, each with who sees it", async () => {
    const { controller, tokens } = build();
    const changes = await controller.characterTokenChanges(ANA);
    expect(changes?.length).toBeGreaterThan(0);
    for (const change of changes ?? []) {
      expect(change.token.characterId).toBe(ANA);
      expect(change.audience).toBe(
        change.token.sceneId === LIVE && !change.token.hidden ? "table" : "gm",
      );
      expect(change.previousAudience).toBe(change.audience);
    }
    vi.mocked(tokens.findManyByCharacter).mockRejectedValueOnce(new Error("down"));
    expect(await controller.characterTokenChanges(ANA)).toBeNull();
  });

  it("tells a failed status lookup apart from nobody to tell", async () => {
    const { controller, tokens } = build();
    vi.mocked(tokens.listStatuses).mockRejectedValue(new Error("down"));
    expect(await controller.characterStatusDeliveries([BRUNO])).toBeNull();
  });
});
