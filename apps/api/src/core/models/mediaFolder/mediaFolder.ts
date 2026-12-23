import { insertAt, isSameOrDescendant } from "@magista/shared";

import { IMAGE_ORDER_LOCK } from "@/core/models/mediaAsset";
import { getDatabase } from "@/core/services/database";
import type { Prisma } from "@/generated/prisma/client";

import { FOLDER_ORDER, IMAGE_ORDER } from "./mediaFolder.constants";
import type { IMediaFolderModels } from "./mediaFolder.types";
import { toMediaFolder, toMediaFolderLink } from "./mediaFolder.utils";

type Tx = Prisma.TransactionClient;

async function writeFolderOrder(tx: Tx, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await tx.$executeRaw`
    UPDATE "media_folders" AS f SET "position" = (v.ord - 1)::int
    FROM unnest(${ids}::uuid[]) WITH ORDINALITY AS v(id, ord) WHERE f."id" = v.id`;
}

async function writeImageOrder(tx: Tx, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await tx.$executeRaw`
    UPDATE "media_assets" AS a SET "position" = (v.ord - 1)::int
    FROM unnest(${ids}::uuid[]) WITH ORDINALITY AS v(id, ord) WHERE a."id" = v.id`;
}

async function folderIdsIn(tx: Tx, parentId: string | null): Promise<string[]> {
  const rows = await tx.mediaFolder.findMany({
    where: { parentId },
    select: { id: true },
    orderBy: FOLDER_ORDER,
  });
  return rows.map((row) => row.id);
}

async function imageIdsIn(tx: Tx, folderId: string | null): Promise<string[]> {
  const rows = await tx.mediaAsset.findMany({
    where: { folderId },
    select: { id: true },
    orderBy: IMAGE_ORDER,
  });
  return rows.map((row) => row.id);
}

const lockImageOrder = (tx: Tx) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(${IMAGE_ORDER_LOCK})`;

const list: IMediaFolderModels["list"] = async () => {
  const rows = await getDatabase().mediaFolder.findMany({ orderBy: FOLDER_ORDER });
  return rows.map(toMediaFolder);
};

const findById: IMediaFolderModels["findById"] = async (id) => {
  const row = await getDatabase().mediaFolder.findUnique({ where: { id } });
  return row ? toMediaFolder(row) : null;
};

const create: IMediaFolderModels["create"] = async (name, parentId) => {
  const row = await getDatabase().$transaction(async (tx) => {
    const last = await tx.mediaFolder.aggregate({ where: { parentId }, _max: { position: true } });
    return tx.mediaFolder.create({
      data: { name, parentId, position: (last._max.position ?? -1) + 1 },
    });
  });
  return toMediaFolder(row);
};

const rename: IMediaFolderModels["rename"] = async (id, name) => {
  const { count } = await getDatabase().mediaFolder.updateMany({ where: { id }, data: { name } });
  return count === 1 ? findById(id) : null;
};

const remove: IMediaFolderModels["remove"] = async (id) =>
  getDatabase().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "media_folders" ORDER BY "id" FOR UPDATE`;
    await lockImageOrder(tx);
    const folder = await tx.mediaFolder.findUnique({ where: { id } });
    if (!folder) return false;
    const parentId = folder.parentId;
    const movedFolders = await folderIdsIn(tx, id);
    const movedImages = await imageIdsIn(tx, id);
    await tx.mediaFolder.updateMany({ where: { parentId: id }, data: { parentId } });
    await tx.mediaAsset.updateMany({ where: { folderId: id }, data: { folderId: parentId } });
    await tx.mediaFolder.delete({ where: { id } });
    const siblingFolders = (await folderIdsIn(tx, parentId)).filter(
      (existing) => !movedFolders.includes(existing),
    );
    const siblingImages = (await imageIdsIn(tx, parentId)).filter(
      (existing) => !movedImages.includes(existing),
    );
    await writeFolderOrder(tx, [...siblingFolders, ...movedFolders]);
    await writeImageOrder(tx, [...siblingImages, ...movedImages]);
    return true;
  });

const moveFolder: IMediaFolderModels["moveFolder"] = async (id, parentId, index) =>
  getDatabase().$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string; parentId: string | null }[]>`
      SELECT "id", "parentId" FROM "media_folders" ORDER BY "id" FOR UPDATE`;
    if (parentId && isSameOrDescendant(rows.map(toMediaFolderLink), parentId, id)) return false;
    const folder = rows.find((row) => row.id === id);
    if (!folder) return false;
    await tx.mediaFolder.update({ where: { id }, data: { parentId } });
    if (folder.parentId !== parentId)
      await writeFolderOrder(tx, await folderIdsIn(tx, folder.parentId));
    await writeFolderOrder(tx, insertAt(await folderIdsIn(tx, parentId), id, index));
    return true;
  });

const moveImage: IMediaFolderModels["moveImage"] = async (id, folderId, index) =>
  getDatabase().$transaction(async (tx) => {
    await lockImageOrder(tx);
    const image = await tx.mediaAsset.findUnique({ where: { id }, select: { folderId: true } });
    if (!image) return false;
    await tx.mediaAsset.update({ where: { id }, data: { folderId } });
    if (image.folderId !== folderId)
      await writeImageOrder(tx, await imageIdsIn(tx, image.folderId));
    await writeImageOrder(tx, insertAt(await imageIdsIn(tx, folderId), id, index));
    return true;
  });

const moveImages: IMediaFolderModels["moveImages"] = async (ids, folderId) =>
  getDatabase().$transaction(async (tx) => {
    await lockImageOrder(tx);
    const rows = await tx.mediaAsset.findMany({
      where: { id: { in: ids } },
      select: { id: true, folderId: true },
    });
    if (rows.length === 0) return 0;
    const moving = ids.filter((id) => rows.some((row) => row.id === id));
    const sources = new Set(rows.map((row) => row.folderId).filter((id) => id !== folderId));
    await tx.mediaAsset.updateMany({ where: { id: { in: moving } }, data: { folderId } });
    for (const source of sources) await writeImageOrder(tx, await imageIdsIn(tx, source));
    const rest = (await imageIdsIn(tx, folderId)).filter((id) => !moving.includes(id));
    await writeImageOrder(tx, [...moving, ...rest]);
    return moving.length;
  });

export const mediaFolderModels: IMediaFolderModels = {
  list,
  findById,
  create,
  rename,
  remove,
  moveFolder,
  moveImage,
  moveImages,
};
