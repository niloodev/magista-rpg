import { insertAt, isSameOrDescendant } from "@magista/shared";

import { getDatabase } from "@/core/services/database";
import type { Prisma } from "@/generated/prisma/client";

import { FOLDER_ORDER } from "./journalFolder.constants";
import type { IJournalFolderModels } from "./journalFolder.types";
import { toJournalFolder, toFolderLink } from "./journalFolder.utils";

type Tx = Prisma.TransactionClient;

async function writeFolderOrder(tx: Tx, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await tx.$executeRaw`
    UPDATE "journal_folders" AS f SET "position" = (v.ord - 1)::int
    FROM unnest(${ids}::uuid[]) WITH ORDINALITY AS v(id, ord) WHERE f."id" = v.id`;
}

async function writeDocumentOrder(tx: Tx, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await tx.$executeRaw`
    UPDATE "journal_documents" AS d SET "position" = (v.ord - 1)::int
    FROM unnest(${ids}::uuid[]) WITH ORDINALITY AS v(id, ord) WHERE d."id" = v.id`;
}

async function folderIdsIn(tx: Tx, parentId: string | null): Promise<string[]> {
  const rows = await tx.journalFolder.findMany({
    where: { parentId },
    select: { id: true },
    orderBy: FOLDER_ORDER,
  });
  return rows.map((row) => row.id);
}

async function documentIdsIn(tx: Tx, folderId: string | null): Promise<string[]> {
  const rows = await tx.journalDocument.findMany({
    where: { folderId },
    select: { id: true },
    orderBy: FOLDER_ORDER,
  });
  return rows.map((row) => row.id);
}

const list: IJournalFolderModels["list"] = async () => {
  const rows = await getDatabase().journalFolder.findMany({ orderBy: FOLDER_ORDER });
  return rows.map(toJournalFolder);
};

const findById: IJournalFolderModels["findById"] = async (id) => {
  const row = await getDatabase().journalFolder.findUnique({ where: { id } });
  return row ? toJournalFolder(row) : null;
};

const create: IJournalFolderModels["create"] = async (name, parentId) => {
  const row = await getDatabase().$transaction(async (tx) => {
    const last = await tx.journalFolder.aggregate({
      where: { parentId },
      _max: { position: true },
    });
    return tx.journalFolder.create({
      data: { name, parentId, position: (last._max.position ?? -1) + 1 },
    });
  });
  return toJournalFolder(row);
};

const rename: IJournalFolderModels["rename"] = async (id, name) => {
  const { count } = await getDatabase().journalFolder.updateMany({
    where: { id },
    data: { name },
  });
  return count === 1 ? findById(id) : null;
};

const remove: IJournalFolderModels["remove"] = async (id) =>
  getDatabase().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "journal_folders" ORDER BY "id" FOR UPDATE`;
    const folder = await tx.journalFolder.findUnique({ where: { id } });
    if (!folder) return false;
    const parentId = folder.parentId;
    const movedFolders = await folderIdsIn(tx, id);
    const movedDocuments = await documentIdsIn(tx, id);
    await tx.journalFolder.updateMany({ where: { parentId: id }, data: { parentId } });
    await tx.journalDocument.updateMany({ where: { folderId: id }, data: { folderId: parentId } });
    await tx.journalFolder.delete({ where: { id } });
    const siblingFolders = (await folderIdsIn(tx, parentId)).filter(
      (existing) => !movedFolders.includes(existing),
    );
    const siblingDocuments = (await documentIdsIn(tx, parentId)).filter(
      (existing) => !movedDocuments.includes(existing),
    );
    await writeFolderOrder(tx, [...siblingFolders, ...movedFolders]);
    await writeDocumentOrder(tx, [...siblingDocuments, ...movedDocuments]);
    return true;
  });

const moveFolder: IJournalFolderModels["moveFolder"] = async (id, parentId, index) =>
  getDatabase().$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string; parentId: string | null }[]>`
      SELECT "id", "parentId" FROM "journal_folders" ORDER BY "id" FOR UPDATE`;
    if (parentId && isSameOrDescendant(rows.map(toFolderLink), parentId, id)) return false;
    const folder = rows.find((row) => row.id === id);
    if (!folder) return false;
    await tx.journalFolder.update({ where: { id }, data: { parentId } });
    if (folder.parentId !== parentId)
      await writeFolderOrder(tx, await folderIdsIn(tx, folder.parentId));
    await writeFolderOrder(tx, insertAt(await folderIdsIn(tx, parentId), id, index));
    return true;
  });

const moveDocument: IJournalFolderModels["moveDocument"] = async (id, folderId, index) => {
  await getDatabase().$transaction(async (tx) => {
    const document = await tx.journalDocument.findUniqueOrThrow({
      where: { id },
      select: { folderId: true },
    });
    await tx.journalDocument.update({ where: { id }, data: { folderId } });
    if (document.folderId !== folderId)
      await writeDocumentOrder(tx, await documentIdsIn(tx, document.folderId));
    await writeDocumentOrder(tx, insertAt(await documentIdsIn(tx, folderId), id, index));
  });
};

export const journalFolderModels: IJournalFolderModels = {
  list,
  findById,
  create,
  rename,
  remove,
  moveFolder,
  moveDocument,
};
