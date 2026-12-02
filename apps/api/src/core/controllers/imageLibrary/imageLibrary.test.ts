import { isErrorResult, type ILibraryImage } from "@magista/shared";
import { describe, expect, it, vi } from "vitest";

import { createImageLibraryController } from "./imageLibrary";
import { imageLibraryErrors } from "./imageLibrary.errors";

const GM = { accountId: "gm", role: "GM" as const };
const PLAYER = { accountId: "p1", role: "PLAYER" as const };
const IMAGE_ID = "6f1c0b2e-8a43-4c4e-9b8d-2f3a1c5d7e90";
const FOLDER_ID = "0b6d1d4e-1f6c-4b8a-9b3a-1c2d3e4f5a6b";
const OTHER_FOLDER = "1c7e2e5f-2a7d-4c9b-8c4b-2d3e4f5a6b7c";
const KEY = `media/${IMAGE_ID}/full.webp`;

const IMAGE: ILibraryImage = {
  id: IMAGE_ID,
  name: "cripta",
  folderId: null,
  position: 0,
  url: `/media/${KEY}`,
  thumbUrl: null,
  displayUrl: null,
  width: 100,
  height: 50,
  bytes: 10,
  contentType: "image/webp",
  createdAt: "2026-12-01T00:00:00.000Z",
  usageCount: 0,
};

function build(
  options: {
    usages?: number;
    existing?: boolean;
    size?: number;
    showing?: boolean;
    recent?: boolean;
  } = {},
) {
  const asset = {
    id: IMAGE_ID,
    hash: "h",
    key: KEY,
    thumbKey: null,
    displayKey: null,
    width: 100,
    height: 50,
    bytes: 10,
    contentType: "image/webp",
  };
  const images = {
    listLibrary: vi.fn(async () => [IMAGE]),
    findImage: vi.fn(async (id: string) => (id === IMAGE_ID ? IMAGE : null)),
    findById: vi.fn(async (id: string) => (id === IMAGE_ID ? asset : null)),
    rename: vi.fn(async (id: string) => id === IMAGE_ID),
    listUsages: vi.fn(async () =>
      Array.from({ length: options.usages ?? 0 }, () => ({
        kind: "avatar" as const,
        label: "Avatar de Talis",
      })),
    ),
  };
  const folderRows = [
    { id: FOLDER_ID, name: "Mapas", parentId: null, position: 0 },
    { id: OTHER_FOLDER, name: "Cripta", parentId: FOLDER_ID, position: 0 },
  ];
  const folders = {
    list: vi.fn(async () => folderRows),
    findById: vi.fn(async (id: string) => folderRows.find((row) => row.id === id) ?? null),
    create: vi.fn(async (name: string, parentId: string | null) => ({
      id: "new",
      name,
      parentId,
      position: 0,
    })),
    rename: vi.fn(async (id: string, name: string) =>
      id === FOLDER_ID ? { id, name, parentId: null, position: 0 } : null,
    ),
    remove: vi.fn(async (id: string) => id === FOLDER_ID),
    moveFolder: vi.fn(async () => true),
    moveImage: vi.fn(async () => true),
    moveImages: vi.fn(async (ids: string[]) => ids.length),
  };
  const assets = {
    ingest: vi.fn(async () => ({
      id: IMAGE_ID,
      key: KEY,
      width: 100,
      height: 50,
      existing: options.existing ?? false,
    })),
    discard: vi.fn(async () => !options.recent),
  };
  const side = options.size ?? 100;
  const controller = createImageLibraryController({
    images,
    folders,
    assets,
    readSize: (body) => (body.toString() === "nope" ? null : { width: side, height: side }),
    isShowcased: () => options.showing ?? false,
  });
  return { controller, images, folders, assets };
}

describe("image library", () => {
  it("is only for the GM", async () => {
    const { controller } = build();
    expect(await controller.list(PLAYER)).toEqual({ error: imageLibraryErrors.gmOnly });
    expect(
      await controller.upload(PLAYER, {
        file: Buffer.from("a"),
        fileName: "a.png",
        folderId: null,
      }),
    ).toEqual({ error: imageLibraryErrors.gmOnly });
    expect(await controller.remove(PLAYER, IMAGE_ID)).toEqual({ error: imageLibraryErrors.gmOnly });
  });

  it("lists images and folders", async () => {
    const { controller } = build();
    const result = await controller.list(GM);
    expect(isErrorResult(result) ? null : result.payload.images).toEqual([IMAGE]);
  });

  it("uploads into a folder named after the file, and says when it was already there", async () => {
    const { controller, assets } = build({ existing: true });
    const result = await controller.upload(GM, {
      file: Buffer.from("a"),
      fileName: "cripta_do_rei.png",
      folderId: FOLDER_ID,
    });
    expect(assets.ingest).toHaveBeenCalledWith(Buffer.from("a"), {
      name: "cripta do rei",
      folderId: FOLDER_ID,
      linked: false,
    });
    expect(result).toMatchObject({
      message: "Essa imagem já estava na biblioteca.",
      payload: { existing: true },
    });
  });

  it("refuses missing, invalid and oversized uploads and unknown folders", async () => {
    const { controller } = build();
    const send = (file: Buffer | undefined, folderId: unknown = "") =>
      controller.upload(GM, { file, fileName: "x.png", folderId });
    expect(await send(undefined)).toEqual({ error: imageLibraryErrors.imageMissing });
    expect(await send(Buffer.from("nope"))).toEqual({ error: imageLibraryErrors.imageInvalid });
    expect(await send(Buffer.from("a"), "not-an-id")).toEqual({
      error: imageLibraryErrors.folderNotFound,
    });
    expect(await send(Buffer.from("a"), "2d8f3f6a-3b8e-4dac-9d5c-3e4f5a6b7c8d")).toEqual({
      error: imageLibraryErrors.folderNotFound,
    });
    const huge = build({ size: 20_000 });
    expect(
      await huge.controller.upload(GM, { file: Buffer.from("a"), fileName: "x", folderId: null }),
    ).toEqual({ error: imageLibraryErrors.imageTooBig });
  });

  it("does not delete an image in use, and lists where it is used", async () => {
    const { controller, assets } = build({ usages: 2 });
    expect(await controller.remove(GM, IMAGE_ID)).toEqual({ error: imageLibraryErrors.inUse });
    expect(assets.discard).not.toHaveBeenCalled();
    const usages = await controller.usages(GM, IMAGE_ID);
    expect(isErrorResult(usages) ? [] : usages.payload).toHaveLength(2);
  });

  it("deletes an image nothing uses", async () => {
    const { controller, assets } = build();
    expect(await controller.remove(GM, IMAGE_ID)).toMatchObject({ payload: { id: IMAGE_ID } });
    expect(assets.discard).toHaveBeenCalledWith(IMAGE_ID, KEY);
    expect(await controller.remove(GM, "2d8f3f6a-3b8e-4dac-9d5c-3e4f5a6b7c8d")).toEqual({
      error: imageLibraryErrors.imageNotFound,
    });
  });

  it("does not delete an image being shown or linked a moment ago", async () => {
    expect(await build({ showing: true }).controller.remove(GM, IMAGE_ID)).toEqual({
      error: imageLibraryErrors.showcasing,
    });
    expect(await build({ recent: true }).controller.remove(GM, IMAGE_ID)).toEqual({
      error: imageLibraryErrors.recentlyLinked,
    });
  });

  it("renames and deletes folders only for the GM", async () => {
    const { controller } = build();
    expect(await controller.renameFolder(PLAYER, FOLDER_ID, { name: "X" })).toEqual({
      error: imageLibraryErrors.gmOnly,
    });
    expect(await controller.renameFolder(GM, "x", { name: "X" })).toEqual({
      error: imageLibraryErrors.folderNotFound,
    });
    expect(await controller.renameFolder(GM, FOLDER_ID, { name: " " })).toEqual({
      error: imageLibraryErrors.invalidFolderName,
    });
    expect(await controller.renameFolder(GM, FOLDER_ID, { name: "Cenas" })).toMatchObject({
      payload: { name: "Cenas" },
    });
    expect(await controller.renameFolder(GM, OTHER_FOLDER, { name: "Cenas" })).toEqual({
      error: imageLibraryErrors.folderNotFound,
    });
    expect(await controller.deleteFolder(PLAYER, FOLDER_ID)).toEqual({
      error: imageLibraryErrors.gmOnly,
    });
    expect(await controller.deleteFolder(GM, OTHER_FOLDER)).toEqual({
      error: imageLibraryErrors.folderNotFound,
    });
    expect(await controller.deleteFolder(GM, FOLDER_ID)).toMatchObject({
      payload: { id: FOLDER_ID },
    });
  });

  it("moves several images at once into an existing folder", async () => {
    const { controller, folders } = build();
    expect(
      await controller.moveMany(GM, { ids: [IMAGE_ID, IMAGE_ID], folderId: FOLDER_ID }),
    ).toEqual({
      message: "Imagens movidas",
      payload: { moved: 1 },
    });
    expect(folders.moveImages).toHaveBeenCalledWith([IMAGE_ID], FOLDER_ID);
    expect(await controller.moveMany(GM, { ids: [], folderId: null })).toEqual({
      error: imageLibraryErrors.invalidMove,
    });
    expect(await controller.moveMany(PLAYER, { ids: [IMAGE_ID], folderId: null })).toEqual({
      error: imageLibraryErrors.gmOnly,
    });
  });

  it("renames images with a valid name", async () => {
    const { controller } = build();
    expect(await controller.rename(GM, IMAGE_ID, { name: " " })).toEqual({
      error: imageLibraryErrors.invalidName,
    });
    expect(await controller.rename(GM, IMAGE_ID, { name: "Cripta" })).toMatchObject({
      payload: { id: IMAGE_ID },
    });
  });

  it("moves images and folders, refusing a folder inside itself", async () => {
    const { controller, folders } = build();
    expect(
      await controller.move(GM, { kind: "image", id: IMAGE_ID, parentId: FOLDER_ID, index: 0 }),
    ).toMatchObject({ payload: null });
    expect(folders.moveImage).toHaveBeenCalledWith(IMAGE_ID, FOLDER_ID, 0);
    expect(
      await controller.move(GM, {
        kind: "folder",
        id: FOLDER_ID,
        parentId: OTHER_FOLDER,
        index: 0,
      }),
    ).toEqual({ error: imageLibraryErrors.invalidFolderMove });
  });

  it("creates folders only under existing ones", async () => {
    const { controller } = build();
    expect(
      await controller.createFolder(GM, {
        name: "NPCs",
        parentId: "2d8f3f6a-3b8e-4dac-9d5c-3e4f5a6b7c8d",
      }),
    ).toEqual({ error: imageLibraryErrors.folderNotFound });
    expect(await controller.createFolder(GM, { name: "NPCs", parentId: FOLDER_ID })).toMatchObject({
      payload: { name: "NPCs", parentId: FOLDER_ID },
    });
  });
});
