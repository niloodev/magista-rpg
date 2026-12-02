import { describe, expect, it, vi } from "vitest";

import type { IMediaAsset } from "@/core/models/mediaAsset";

import { createImageAssets } from "./mediaAsset";

const ID = "6f1c0b2e-8a43-4c4e-9b8d-2f3a1c5d7e90";
const KEY = `media/${ID}/full.webp`;
const ASSET_ROW = {
  id: "row",
  hash: "h",
  key: "media/row/full.webp",
  thumbKey: null,
  displayKey: null,
  width: 9000,
  height: 3000,
  bytes: 1,
  contentType: "image/webp",
};

const PLACE = { name: "Talis · avatar", folderId: null, linked: true };

function build(
  options: {
    stored?: IMediaAsset[];
    refs?: number;
    raceLost?: boolean;
    legacy?: string[];
    createFails?: boolean;
    inUse?: boolean;
  } = {},
) {
  const rows = [...(options.stored ?? [])];
  const assets = {
    linkByHash: vi.fn(async (hash: string) => rows.find((row) => row.hash === hash) ?? null),
    findByKey: vi.fn(async () => null),
    findById: vi.fn(async () => null),
    link: vi.fn(async () => null),
    create: vi.fn(async (asset: IMediaAsset) => {
      if (options.createFails) throw new Error("db down");
      if (options.raceLost) {
        rows.push({ ...asset, id: "winner", key: "media/winner/full.webp" });
        return null;
      }
      rows.push(asset);
      return asset;
    }),
    countReferences: vi.fn(async () => options.refs ?? 0),
    listLibrary: vi.fn(async () => []),
    findImage: vi.fn(async () => null),
    rename: vi.fn(async () => true),
    listUsages: vi.fn(async (key: string) =>
      key.includes("avatar") ? [{ kind: "avatar" as const, label: "Avatar de Talis" }] : [],
    ),
    removeUnused: vi.fn(async () => !options.inUse),
    listLegacyKeys: vi.fn(async () => options.legacy ?? []),
    replaceKey: vi.fn(async () => undefined),
    listMissingDisplay: vi.fn(async () => [
      { ...ASSET_ROW, id: "big", key: "media/big/full.webp" },
      { ...ASSET_ROW, id: "gone", key: "media/gone/full.webp" },
    ]),
    setDisplayKey: vi.fn(async () => undefined),
  };
  const files = {
    put: vi.fn(async (assetId: string) => ({
      key: `media/${assetId}/full.webp`,
      thumbKey: `media/${assetId}/thumb.webp`,
      displayKey: null,
      bytes: 10,
      contentType: "image/webp",
    })),
    readOriginal: vi.fn(async (key: string) => (key.includes("gone") ? null : Buffer.from(key))),
    remove: vi.fn(async () => undefined),
    removeKey: vi.fn(async () => undefined),
    putDisplay: vi.fn(async (assetId: string) => `media/${assetId}/display.webp`),
  };
  const service = createImageAssets({
    assets,
    files,
    readSize: (body) => (body.toString() === "nope" ? null : { width: 40, height: 20 }),
    hash: (body) => `hash-${body.toString()}`,
    newId: () => ID,
  });
  return { service, assets, files };
}

describe("image assets", () => {
  it("stores new bytes once, optimized with a thumbnail, named in the library", async () => {
    const { service, files, assets } = build();
    expect(await service.ingest(Buffer.from("a"), PLACE)).toEqual({
      id: ID,
      key: KEY,
      width: 40,
      height: 20,
      existing: false,
    });
    expect(files.put).toHaveBeenCalledWith(ID, Buffer.from("a"));
    expect(assets.create).toHaveBeenCalledWith(
      expect.objectContaining({ hash: "hash-a", key: KEY }),
      PLACE,
    );
    expect(await service.ingest(Buffer.from("nope"), PLACE)).toBeNull();
  });

  it("reuses the asset of the same bytes instead of writing a duplicate", async () => {
    const existing = {
      id: "old",
      hash: "hash-a",
      key: "media/old/full.webp",
      thumbKey: null,
      displayKey: null,
      width: 4,
      height: 2,
      bytes: 1,
      contentType: "image/webp",
    };
    const { service, files } = build({ stored: [existing] });
    expect(await service.ingest(Buffer.from("a"), PLACE)).toEqual({
      id: "old",
      key: "media/old/full.webp",
      width: 4,
      height: 2,
      existing: true,
    });
    expect(files.put).not.toHaveBeenCalled();
  });

  it("drops its own files when another upload of the same bytes won", async () => {
    const { service, files } = build({ raceLost: true });
    expect(await service.ingest(Buffer.from("a"), PLACE)).toMatchObject({
      key: "media/winner/full.webp",
      existing: true,
    });
    expect(files.remove).toHaveBeenCalledWith(ID);
  });

  it("drops its files and fails when saving the new asset breaks", async () => {
    const { service, files } = build({ createFails: true });
    await expect(service.ingest(Buffer.from("a"), PLACE)).rejects.toThrow("db down");
    expect(files.remove).toHaveBeenCalledWith(ID);
  });

  it("keeps assets in the library when nothing uses them anymore", async () => {
    const { service, files, assets } = build({ refs: 0 });
    await service.release(KEY);
    expect(assets.removeUnused).not.toHaveBeenCalled();
    expect(files.remove).not.toHaveBeenCalled();
    await service.release(null);
  });

  it("deletes an older image only when nothing else uses it", async () => {
    const shared = build({ refs: 1 });
    await shared.service.release(`legacy/avatars/${ID}.png`);
    expect(shared.files.removeKey).not.toHaveBeenCalled();
    const free = build({ refs: 0 });
    await free.service.release(`characters/${ID}/avatar-${ID}.png`);
    expect(free.files.removeKey).toHaveBeenCalledWith(`characters/${ID}/avatar-${ID}.png`);
  });

  it("discards an asset and its files only when nothing uses it", async () => {
    const used = build({ inUse: true });
    expect(await used.service.discard(ID, KEY)).toBe(false);
    expect(used.files.remove).not.toHaveBeenCalled();
    const free = build();
    expect(await free.service.discard(ID, KEY)).toBe(true);
    expect(free.files.remove).toHaveBeenCalledWith(ID);
  });
});

describe("moving older images into assets", () => {
  it("re-links each older image to its asset, named after its use, and deletes the old file", async () => {
    const legacy = ["characters/a/avatar-1.png", "arena/maps/b/map-gone.png"];
    const { service, assets, files } = build({ legacy });
    const lines: string[] = [];
    expect(await service.adoptLegacy((line) => lines.push(line))).toEqual({ moved: 1, failed: 1 });
    expect(assets.create).toHaveBeenCalledWith(expect.anything(), {
      name: "Avatar de Talis",
      folderId: null,
      linked: true,
    });
    expect(assets.replaceKey).toHaveBeenCalledWith("characters/a/avatar-1.png", KEY);
    expect(files.removeKey).toHaveBeenCalledWith("characters/a/avatar-1.png");
    expect(files.removeKey).not.toHaveBeenCalledWith("arena/maps/b/map-gone.png");
    expect(lines).toHaveLength(2);
  });
});

describe("display versions of older big images", () => {
  it("creates the display version of each big image still without one", async () => {
    const { service, assets } = build();
    const lines: string[] = [];
    expect(await service.backfillDisplays((line) => lines.push(line))).toEqual({
      made: 1,
      failed: 1,
    });
    expect(assets.setDisplayKey).toHaveBeenCalledWith("big", "media/big/display.webp");
    expect(lines).toHaveLength(2);
  });
});
