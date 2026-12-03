import { isErrorResult, type IFolder } from "@magista/shared";
import { describe, expect, it, vi } from "vitest";

import type { IJournalDocumentModels, IJournalRecord } from "@/core/models/journalDocument";
import type { IJournalFolderModels } from "@/core/models/journalFolder";

import { createJournalController } from "./journal";
import { journalErrors } from "./journal.errors";

const GM = { accountId: "gm", role: "GM" as const };
const ALICE = "0b6d1d4e-1f6c-4b8a-9b3a-1c2d3e4f5a6b";
const BOB = "1c7e2e5f-2a7d-4c9b-8c4b-2d3e4f5a6b7c";
const ALICE_VIEWER = { accountId: ALICE, role: "PLAYER" as const };
const BOB_VIEWER = { accountId: BOB, role: "PLAYER" as const };
const DOC = "6f1c0b2e-8a43-4c4e-9b8d-2f3a1c5d7e90";
const OTHER_DOC = "7a2d1c3f-9b54-4d5f-8c9e-3a4b2d6e8f01";
const FOLDER = "8b3e2d4a-0c65-4e6a-9d0f-4b5c3e7f9a12";
const EMPTY_FOLDER = "9c4f3e5b-1d76-4f7b-8e1a-5c6d4f8a0b23";
const ASSET = "a1b2c3d4-0000-4000-8000-000000000009";
const HUGE_ASSET = "a1b2c3d4-0000-4000-8000-00000000000a";

function record(overrides: Partial<IJournalRecord>): IJournalRecord {
  return {
    id: DOC,
    name: "Carta do duque",
    folderId: FOLDER,
    position: 0,
    imageKey: null,
    thumbUrl: null,
    body: "Encontrem-me no porto.",
    gmNotes: "O duque mente.",
    sharedWithAll: false,
    accountIds: [],
    updatedAt: "2026-12-02T00:00:00.000Z",
    ...overrides,
  };
}

function build() {
  const store = new Map<string, IJournalRecord>([
    [DOC, record({})],
    [OTHER_DOC, record({ id: OTHER_DOC, name: "Mapa rasgado", folderId: null })],
  ]);
  const folderList: IFolder[] = [
    { id: FOLDER, name: "Porto", parentId: null, position: 0 },
    { id: EMPTY_FOLDER, name: "Traição", parentId: FOLDER, position: 1 },
  ];
  const withImage = (entry: IJournalRecord) => ({ ...entry, image: null });
  const audience = (entry: IJournalRecord) => ({
    sharedWithAll: entry.sharedWithAll,
    accountIds: [...entry.accountIds],
  });
  const documents: IJournalDocumentModels = {
    list: vi.fn(async () => [...store.values()]),
    listVisibleFor: vi.fn(async (accountId: string) =>
      [...store.values()].filter(
        (entry) => entry.sharedWithAll || entry.accountIds.includes(accountId),
      ),
    ),
    findById: vi.fn(async (id: string) => {
      const entry = store.get(id);
      return entry ? withImage(entry) : null;
    }),
    exists: vi.fn(async (id: string) => store.has(id)),
    create: vi.fn(async (input) => {
      const created = record({ ...input, id: "c0000000-0000-4000-8000-000000000001" });
      store.set(created.id, created);
      return created;
    }),
    update: vi.fn(async (id, patch) => {
      const entry = store.get(id);
      if (!entry) return null;
      const next = { ...entry, ...patch };
      store.set(id, next);
      return next;
    }),
    setImageKey: vi.fn(async (id, key) => {
      const entry = store.get(id);
      if (!entry) return null;
      store.set(id, { ...entry, imageKey: key });
      return { document: { ...entry, imageKey: key }, previousKey: entry.imageKey };
    }),
    remove: vi.fn(async (id) => {
      const entry = store.get(id);
      if (!entry) return null;
      store.delete(id);
      return { ...audience(entry), imageKey: entry.imageKey };
    }),
    setAccess: vi.fn(async (id, all, accountIds) => {
      const entry = store.get(id);
      if (!entry) return null;
      const next = { ...entry, sharedWithAll: all, accountIds };
      store.set(id, next);
      return { document: next, previous: audience(entry) };
    }),
    grant: vi.fn(async (id, accountIds) => {
      const entry = store.get(id);
      if (!entry) return null;
      const next = accountIds
        ? { ...entry, accountIds: [...new Set([...entry.accountIds, ...accountIds])] }
        : { ...entry, sharedWithAll: true };
      store.set(id, next);
      return { document: withImage(next), previous: audience(entry) };
    }),
  };
  const folders: IJournalFolderModels = {
    list: vi.fn(async () => folderList),
    findById: vi.fn(async (id: string) => folderList.find((folder) => folder.id === id) ?? null),
    create: vi.fn(async (name: string, parentId: string | null) => ({
      id: "f0000000-0000-4000-8000-000000000001",
      name,
      parentId,
      position: 2,
    })),
    rename: vi.fn(async (id: string, name: string) => {
      const folder = folderList.find((entry) => entry.id === id);
      return folder ? { ...folder, name } : null;
    }),
    remove: vi.fn(async (id: string) => folderList.some((folder) => folder.id === id)),
    moveFolder: vi.fn(async () => true),
    moveDocument: vi.fn(async () => undefined),
  };
  const assets = {
    link: vi.fn(async (id: string) =>
      id === HUGE_ASSET
        ? {
            id,
            hash: "h2",
            key: `media/${HUGE_ASSET}/full.webp`,
            thumbKey: null,
            displayKey: null,
            width: 20000,
            height: 20000,
            bytes: 10,
            contentType: "image/webp",
          }
        : id === ASSET
          ? {
              id,
              hash: "h",
              key: `media/${ASSET}/full.webp`,
              thumbKey: null,
              displayKey: null,
              width: 800,
              height: 600,
              bytes: 10,
              contentType: "image/webp",
            }
          : null,
    ),
    release: vi.fn(async () => undefined),
  };
  const controller = createJournalController({
    documents,
    folders,
    accounts: {
      countPlayersByIds: vi.fn(
        async (ids: string[]) => ids.filter((id) => [ALICE, BOB].includes(id)).length,
      ),
    },
    assets,
    createId: () => "card-1",
    now: () => new Date("2026-12-02T12:00:00.000Z"),
  });
  return { controller, store, documents, folders, assets };
}

describe("journal controller: reading", () => {
  it("gives the GM every document with who sees it", async () => {
    const { controller } = build();
    const result = await controller.list(GM);
    if (isErrorResult(result)) throw new Error(result.error);
    expect(result.payload.documents).toHaveLength(2);
    expect(result.payload.documents[0]).toHaveProperty("accountIds");
    expect(result.payload.folders).toHaveLength(2);
  });

  it("gives a player only visible documents and the folders that hold them", async () => {
    const { controller, store } = build();
    store.set(DOC, record({ accountIds: [ALICE] }));
    const result = await controller.list(ALICE_VIEWER);
    if (isErrorResult(result)) throw new Error(result.error);
    expect(result.payload.documents.map((entry) => entry.id)).toEqual([DOC]);
    expect(result.payload.documents[0]).not.toHaveProperty("accountIds");
    expect(result.payload.folders.map((folder) => folder.name)).toEqual(["Porto"]);
  });

  it("refuses a document the player cannot see and hides the GM notes", async () => {
    const { controller, store } = build();
    expect(await controller.get(ALICE_VIEWER, DOC)).toEqual({
      error: journalErrors.documentNotFound,
    });
    store.set(DOC, record({ sharedWithAll: true }));
    const result = await controller.get(BOB_VIEWER, DOC);
    if (isErrorResult(result)) throw new Error(result.error);
    expect(result.payload.body).toBe("Encontrem-me no porto.");
    expect(result.payload).not.toHaveProperty("gmNotes");
    const gm = await controller.get(GM, DOC);
    if (isErrorResult(gm)) throw new Error(gm.error);
    expect(gm.payload.gmNotes).toBe("O duque mente.");
  });
});

describe("journal controller: GM only", () => {
  it("refuses every change from a player", async () => {
    const { controller } = build();
    const results = await Promise.all([
      controller.create(ALICE_VIEWER, { name: "x" }),
      controller.update(ALICE_VIEWER, DOC, { name: "x" }),
      controller.setAccess(ALICE_VIEWER, DOC, { all: true, accountIds: [] }),
      controller.remove(ALICE_VIEWER, DOC),
      controller.reveal(ALICE_VIEWER, { documentId: DOC }),
      controller.createFolder(ALICE_VIEWER, { name: "x" }),
      controller.setImageFromAsset(ALICE_VIEWER, DOC, { assetId: ASSET }),
    ]);
    for (const result of results) expect(result).toEqual({ error: journalErrors.gmOnly });
  });

  it("creates a document only the GM sees", async () => {
    const { controller } = build();
    const result = await controller.create(GM, { name: "Diário", folderId: FOLDER });
    if (isErrorResult(result)) throw new Error(result.error);
    expect(result.payload.value.name).toBe("Diário");
    expect(result.payload.change).toEqual({
      all: false,
      accountIds: [],
      documentIds: [result.payload.value.id],
      tree: true,
    });
    expect(await controller.create(GM, { name: "" })).toEqual({
      error: journalErrors.invalidDocument,
    });
  });

  it("changes access only to player accounts and tells old and new viewers", async () => {
    const { controller, store } = build();
    store.set(DOC, record({ accountIds: [BOB] }));
    expect(await controller.setAccess(GM, DOC, { all: false, accountIds: ["gm"] })).toEqual({
      error: journalErrors.invalidAccess,
    });
    const result = await controller.setAccess(GM, DOC, { all: false, accountIds: [ALICE] });
    if (isErrorResult(result)) throw new Error(result.error);
    expect(result.payload.value.accountIds).toEqual([ALICE]);
    expect(result.payload.change.accountIds.sort()).toEqual([ALICE, BOB].sort());
  });

  it("links a library image and releases the old one", async () => {
    const { controller, store, assets } = build();
    store.set(DOC, record({ imageKey: "media/old/full.webp" }));
    const result = await controller.setImageFromAsset(GM, DOC, { assetId: ASSET });
    if (isErrorResult(result)) throw new Error(result.error);
    expect(store.get(DOC)?.imageKey).toBe(`media/${ASSET}/full.webp`);
    expect(assets.release).toHaveBeenCalledWith("media/old/full.webp");
  });

  it("deletes a document and tells whoever saw it", async () => {
    const { controller, store } = build();
    store.set(DOC, record({ sharedWithAll: true }));
    const result = await controller.remove(GM, DOC);
    if (isErrorResult(result)) throw new Error(result.error);
    expect(result.payload.change.all).toBe(true);
    expect(store.has(DOC)).toBe(false);
  });
});

describe("journal controller: reveal", () => {
  it("grants access to the chosen players without taking anyone's away", async () => {
    const { controller, store } = build();
    store.set(DOC, record({ accountIds: [BOB] }));
    const result = await controller.reveal(GM, { documentId: DOC, accountIds: [ALICE] });
    if (isErrorResult(result)) throw new Error(result.error);
    expect(store.get(DOC)?.accountIds.sort()).toEqual([ALICE, BOB].sort());
    expect(result.payload.accountIds).toEqual([ALICE]);
    expect(result.payload.revealed.audience).toBe("some");
    expect(result.payload.revealed.document).not.toHaveProperty("gmNotes");
    expect(result.payload.card).toMatchObject({
      kind: "journal",
      title: "Carta do duque",
      restricted: true,
      document: { documentId: DOC },
    });
  });

  it("shares with every player when revealed to the whole table", async () => {
    const { controller, store } = build();
    const result = await controller.reveal(GM, { documentId: DOC });
    if (isErrorResult(result)) throw new Error(result.error);
    expect(store.get(DOC)?.sharedWithAll).toBe(true);
    expect(result.payload.accountIds).toBeNull();
    expect(result.payload.change.all).toBe(true);
    expect(result.payload.card.restricted).toBeUndefined();
  });

  it("refuses unknown accounts and documents", async () => {
    const { controller } = build();
    expect(await controller.reveal(GM, { documentId: DOC, accountIds: ["gm"] })).toEqual({
      error: journalErrors.invalidReveal,
    });
    expect(
      await controller.reveal(GM, {
        documentId: DOC,
        accountIds: ["2d8f3f6a-3b8e-4d0c-9d5c-3e4f5a6b7c8d"],
      }),
    ).toEqual({ error: journalErrors.invalidAccess });
    expect(
      await controller.reveal(GM, { documentId: "3e9a4a7b-4c9f-4e1d-8e6d-4f5a6b7c8d9e" }),
    ).toEqual({ error: journalErrors.documentNotFound });
  });
});

describe("journal controller: editing and organizing", () => {
  it("tells only the readers of the document when its text changes, and the tree when renamed", async () => {
    const { controller, store } = build();
    store.set(DOC, record({ accountIds: [ALICE] }));
    const text = await controller.update(GM, DOC, { body: "Novo texto." });
    if (isErrorResult(text)) throw new Error(text.error);
    expect(text.payload.change).toEqual({
      all: false,
      accountIds: [ALICE],
      documentIds: [DOC],
      tree: false,
    });
    const renamed = await controller.update(GM, DOC, { name: "Carta rasgada" });
    if (isErrorResult(renamed)) throw new Error(renamed.error);
    expect(renamed.payload.change.tree).toBe(true);
  });

  it("removes the image and refuses one too large for a document", async () => {
    const { controller, store, assets } = build();
    store.set(DOC, record({ imageKey: "media/old/full.webp" }));
    expect(await controller.setImageFromAsset(GM, DOC, { assetId: HUGE_ASSET })).toEqual({
      error: journalErrors.imageTooBig,
    });
    const removed = await controller.removeImage(GM, DOC);
    if (isErrorResult(removed)) throw new Error(removed.error);
    expect(store.get(DOC)?.imageKey).toBeNull();
    expect(assets.release).toHaveBeenCalledWith("media/old/full.webp");
  });

  it("moves documents and folders, refusing a folder inside itself", async () => {
    const { controller, folders } = build();
    const moved = await controller.move(GM, {
      kind: "document",
      id: DOC,
      parentId: EMPTY_FOLDER,
      index: 0,
    });
    if (isErrorResult(moved)) throw new Error(moved.error);
    expect(moved.payload.change).toMatchObject({ all: true, tree: true });
    expect(folders.moveDocument).toHaveBeenCalledWith(DOC, EMPTY_FOLDER, 0);
    expect(
      await controller.move(GM, { kind: "folder", id: FOLDER, parentId: EMPTY_FOLDER, index: 0 }),
    ).toEqual({ error: journalErrors.invalidFolderMove });
    expect(
      await controller.move(GM, { kind: "document", id: DOC, parentId: OTHER_DOC, index: 0 }),
    ).toEqual({ error: journalErrors.folderNotFound });
    expect(
      await controller.move(GM, {
        kind: "document",
        id: "3e9a4a7b-4c9f-4e1d-8e6d-4f5a6b7c8d9e",
        parentId: null,
        index: 0,
      }),
    ).toEqual({ error: journalErrors.documentNotFound });
  });

  it("creates, renames and deletes folders", async () => {
    const { controller } = build();
    const created = await controller.createFolder(GM, { name: "Cripta", parentId: FOLDER });
    if (isErrorResult(created)) throw new Error(created.error);
    expect(created.payload.change.all).toBe(false);
    const renamed = await controller.renameFolder(GM, FOLDER, { name: "Porto velho" });
    if (isErrorResult(renamed)) throw new Error(renamed.error);
    expect(renamed.payload.value.name).toBe("Porto velho");
    expect(renamed.payload.change.all).toBe(true);
    expect(await controller.renameFolder(GM, OTHER_DOC, { name: "x" })).toEqual({
      error: journalErrors.folderNotFound,
    });
    const deleted = await controller.deleteFolder(GM, FOLDER);
    if (isErrorResult(deleted)) throw new Error(deleted.error);
    expect(await controller.createFolder(GM, { name: "" })).toEqual({
      error: journalErrors.invalidFolderName,
    });
  });
});
