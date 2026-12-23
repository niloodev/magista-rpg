import { beforeEach, describe, expect, it } from "vitest";

import { arenaSceneFolderModels } from "@/core/models/arenaSceneFolder";
import { journalFolderModels } from "@/core/models/journalFolder";
import { mediaFolderModels } from "@/core/models/mediaFolder";
import { getDatabase } from "@/core/services/database";
import {
  createTestCharacter,
  createTestDocument,
  createTestImage,
  createTestScene,
  resetDatabase,
} from "@/tests/database";

import { folderModels } from "./folder";

interface ITreeItem {
  id: string;
  name: string;
  folderId: string | null;
  position: number;
}

interface ITreeCase {
  title: string;
  models: Pick<
    typeof arenaSceneFolderModels,
    "list" | "findById" | "rename" | "remove" | "moveFolder"
  >;
  create: (name: string, parentId: string | null) => Promise<{ id: string }>;
  createItem: (
    name: string,
    data: { folderId?: string | null; position?: number },
  ) => Promise<{ id: string }>;
  moveItem: (id: string, folderId: string | null, index: number) => Promise<unknown>;
  items: () => Promise<ITreeItem[]>;
}

const select = { id: true, name: true, folderId: true, position: true } as const;

const orderBy = { position: "asc" } as const;

const CASES: ITreeCase[] = [
  {
    title: "fichas",
    models: folderModels,
    create: (name, parentId) => folderModels.create({ name, parentId }),
    createItem: createTestCharacter,
    moveItem: folderModels.moveCharacter,
    items: () => getDatabase().character.findMany({ select, orderBy }),
  },
  {
    title: "cenas",
    models: arenaSceneFolderModels,
    create: arenaSceneFolderModels.create,
    createItem: createTestScene,
    moveItem: arenaSceneFolderModels.moveScene,
    items: () => getDatabase().arenaScene.findMany({ select, orderBy }),
  },
  {
    title: "imagens",
    models: mediaFolderModels,
    create: mediaFolderModels.create,
    createItem: createTestImage,
    moveItem: mediaFolderModels.moveImage,
    items: () => getDatabase().mediaAsset.findMany({ select, orderBy }),
  },
  {
    title: "documentos",
    models: journalFolderModels,
    create: journalFolderModels.create,
    createItem: createTestDocument,
    moveItem: journalFolderModels.moveDocument,
    items: () => getDatabase().journalDocument.findMany({ select, orderBy }),
  },
];

describe.each(CASES)("pastas de $title no Postgres", (tree) => {
  const foldersIn = async (parentId: string | null) =>
    (await tree.models.list())
      .filter((folder) => folder.parentId === parentId)
      .sort((left, right) => left.position - right.position)
      .map(({ name, position }) => `${position}:${name}`);
  const itemsIn = async (folderId: string | null) =>
    (await tree.items())
      .filter((item) => item.folderId === folderId)
      .map(({ name, position }) => `${position}:${name}`);

  beforeEach(resetDatabase);

  it("creates after the siblings, finds and renames", async () => {
    const first = await tree.create("A", null);
    await tree.create("B", null);
    await tree.create("Dentro", first.id);
    expect(await foldersIn(null)).toEqual(["0:A", "1:B"]);
    expect(await foldersIn(first.id)).toEqual(["0:Dentro"]);
    expect(await tree.models.rename(first.id, "Z")).toMatchObject({ id: first.id, name: "Z" });
    expect(await tree.models.findById(first.id)).toMatchObject({ name: "Z", parentId: null });
    expect(await tree.models.rename(crypto.randomUUID(), "Nada")).toBeNull();
  });

  it("moves a folder and renumbers both levels", async () => {
    const a = await tree.create("A", null);
    const b = await tree.create("B", null);
    await tree.create("C", null);
    await tree.create("Dentro", a.id);
    expect(await tree.models.moveFolder(b.id, a.id, 0)).toBe(true);
    expect(await foldersIn(null)).toEqual(["0:A", "1:C"]);
    expect(await foldersIn(a.id)).toEqual(["0:B", "1:Dentro"]);
  });

  it("refuses to move a folder into itself, into one inside it, or a missing one", async () => {
    const a = await tree.create("A", null);
    const inner = await tree.create("Dentro", a.id);
    expect(await tree.models.moveFolder(a.id, a.id, 0)).toBe(false);
    expect(await tree.models.moveFolder(a.id, inner.id, 0)).toBe(false);
    expect(await tree.models.moveFolder(crypto.randomUUID(), null, 0)).toBe(false);
    expect(await foldersIn(null)).toEqual(["0:A"]);
  });

  it("two crossed moves at once never make a cycle", async () => {
    const a = await tree.create("A", null);
    const b = await tree.create("B", null);
    const results = await Promise.all([
      tree.models.moveFolder(a.id, b.id, 0),
      tree.models.moveFolder(b.id, a.id, 0),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await foldersIn(null)).toHaveLength(1);
  });

  it("deleting a folder moves what was inside to the end of its parent", async () => {
    const a = await tree.create("A", null);
    await tree.create("B", null);
    await tree.create("Dentro", a.id);
    await tree.createItem("solta", { position: 0 });
    await tree.createItem("x", { folderId: a.id, position: 0 });
    await tree.createItem("y", { folderId: a.id, position: 1 });
    expect(await tree.models.remove(a.id)).toBe(true);
    expect(await foldersIn(null)).toEqual(["0:B", "1:Dentro"]);
    expect(await itemsIn(null)).toEqual(["0:solta", "1:x", "2:y"]);
    expect(await tree.models.remove(a.id)).toBe(false);
  });

  it("moves an item between folders and inside the same one", async () => {
    const a = await tree.create("A", null);
    const x = await tree.createItem("x", { position: 0 });
    await tree.createItem("y", { position: 1 });
    await tree.createItem("z", { folderId: a.id, position: 0 });
    await tree.moveItem(x.id, a.id, 1);
    expect(await itemsIn(null)).toEqual(["0:y"]);
    expect(await itemsIn(a.id)).toEqual(["0:z", "1:x"]);
    await tree.moveItem(x.id, a.id, 0);
    expect(await itemsIn(a.id)).toEqual(["0:x", "1:z"]);
  });
});

describe("casos próprios de cada árvore", () => {
  beforeEach(resetDatabase);

  it("reordering characters never touches the sheet version", async () => {
    const folder = await folderModels.create({ name: "A", parentId: null });
    const sheet = await createTestCharacter("x");
    await folderModels.moveCharacter(sheet.id, folder.id, 0);
    await folderModels.remove(folder.id);
    const stored = await getDatabase().character.findUniqueOrThrow({ where: { id: sheet.id } });
    expect(stored.updatedAt).toEqual(sheet.updatedAt);
  });

  it("moves several images to the top, keeping the order asked", async () => {
    const folder = await mediaFolderModels.create("A", null);
    const x = await createTestImage("x", { position: 0 });
    const y = await createTestImage("y", { position: 1 });
    await createTestImage("z", { position: 2 });
    await createTestImage("w", { folderId: folder.id });
    expect(await mediaFolderModels.moveImages([y.id, x.id, crypto.randomUUID()], folder.id)).toBe(
      2,
    );
    const rows = await getDatabase().mediaAsset.findMany({
      orderBy: [{ folderId: "asc" }, { position: "asc" }],
    });
    expect(rows.filter((row) => row.folderId === folder.id).map((row) => row.name)).toEqual([
      "y",
      "x",
      "w",
    ]);
    expect(rows.filter((row) => !row.folderId).map((row) => row.position)).toEqual([0]);
    expect(await mediaFolderModels.moveImage(crypto.randomUUID(), null, 0)).toBe(false);
  });
});
