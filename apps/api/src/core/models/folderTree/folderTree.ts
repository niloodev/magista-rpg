import { insertAt, isSameOrDescendant, type IFolder } from "@magista/shared";

import { getDatabase } from "@/core/services/database";
import { Prisma } from "@/generated/prisma/client";

import type {
  FolderTreeTx,
  IFolderTree,
  IFolderTreeConfig,
  IFolderTreeModels,
} from "./folderTree.types";

/** The rows inside a folder, or at the top level, written so that the index of the column is used. */
const inside = (column: "parentId" | "folderId", folderId: string | null): Prisma.Sql => {
  const name = Prisma.raw(`"${column}"`);
  return folderId ? Prisma.sql`${name} = ${folderId}::uuid` : Prisma.sql`${name} IS NULL`;
};

/**
 * Data access of an ordered tree of folders with leaves, shared by the sheets, scenes, images and journal. The
 * order is written with plain SQL, so reordering never changes the `updatedAt` of a leaf (the version of a sheet).
 */
export function createFolderTree(config: IFolderTreeConfig): IFolderTree {
  const folders = Prisma.raw(`"${config.folderTable}"`);
  const leaves = Prisma.raw(`"${config.leafTable}"`);
  const leafOrder =
    config.leafTieBreak === "name"
      ? Prisma.sql`"position", "name"`
      : Prisma.sql`"position", "createdAt" DESC`;
  const touch = () =>
    config.touchesLeaf ? Prisma.sql`, "updatedAt" = ${new Date()}` : Prisma.empty;

  const writeOrder = async (tx: FolderTreeTx, table: Prisma.Sql, ids: string[]): Promise<void> => {
    if (ids.length === 0) return;
    await tx.$executeRaw`
      UPDATE ${table} AS t SET "position" = (v.ord - 1)::int
      FROM unnest(${ids}::uuid[]) WITH ORDINALITY AS v(id, ord) WHERE t."id" = v.id`;
  };

  const folderIdsIn = async (tx: FolderTreeTx, parentId: string | null): Promise<string[]> => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM ${folders} WHERE ${inside("parentId", parentId)}
      ORDER BY "position", "name"`;
    return rows.map((row) => row.id);
  };

  const leafIdsIn = async (tx: FolderTreeTx, folderId: string | null): Promise<string[]> => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM ${leaves} WHERE ${inside("folderId", folderId)}
      ORDER BY ${leafOrder}`;
    return rows.map((row) => row.id);
  };

  const lockFolders = (tx: FolderTreeTx) =>
    tx.$queryRaw<{ id: string; parentId: string | null }[]>`
      SELECT "id", "parentId" FROM ${folders} ORDER BY "id" FOR UPDATE`;

  const list: IFolderTreeModels["list"] = () =>
    getDatabase().$queryRaw<IFolder[]>`
      SELECT "id", "name", "parentId", "position" FROM ${folders} ORDER BY "position", "name"`;

  const findById: IFolderTreeModels["findById"] = async (id) => {
    const [folder] = await getDatabase().$queryRaw<IFolder[]>`
      SELECT "id", "name", "parentId", "position" FROM ${folders} WHERE "id" = ${id}::uuid`;
    return folder ?? null;
  };

  const create: IFolderTreeModels["create"] = async (name, parentId) => {
    const [folder] = await getDatabase().$queryRaw<IFolder[]>`
      INSERT INTO ${folders} ("id", "name", "parentId", "position", "updatedAt")
      SELECT ${crypto.randomUUID()}::uuid, ${name}, ${parentId}::uuid, COALESCE(MAX("position"), -1) + 1, ${new Date()}
      FROM ${folders} WHERE ${inside("parentId", parentId)}
      RETURNING "id", "name", "parentId", "position"`;
    if (!folder) throw new Error("A pasta não foi criada");
    return folder;
  };

  const rename: IFolderTreeModels["rename"] = async (id, name) => {
    const [folder] = await getDatabase().$queryRaw<IFolder[]>`
      UPDATE ${folders} SET "name" = ${name}, "updatedAt" = ${new Date()} WHERE "id" = ${id}::uuid
      RETURNING "id", "name", "parentId", "position"`;
    return folder ?? null;
  };

  const remove: IFolderTreeModels["remove"] = (id) =>
    getDatabase().$transaction(async (tx) => {
      const folder = (await lockFolders(tx)).find((row) => row.id === id);
      if (!folder) return false;
      await config.lockLeaves?.(tx);
      const { parentId } = folder;
      const movedFolders = await folderIdsIn(tx, id);
      const movedLeaves = await leafIdsIn(tx, id);
      const siblingFolders = (await folderIdsIn(tx, parentId)).filter((other) => other !== id);
      const siblingLeaves = await leafIdsIn(tx, parentId);
      await tx.$executeRaw`
        UPDATE ${folders} SET "parentId" = ${parentId}::uuid, "updatedAt" = ${new Date()}
        WHERE "parentId" = ${id}::uuid`;
      await tx.$executeRaw`
        UPDATE ${leaves} SET "folderId" = ${parentId}::uuid${touch()} WHERE "folderId" = ${id}::uuid`;
      await tx.$executeRaw`DELETE FROM ${folders} WHERE "id" = ${id}::uuid`;
      await writeOrder(tx, folders, [...siblingFolders, ...movedFolders]);
      await writeOrder(tx, leaves, [...siblingLeaves, ...movedLeaves]);
      return true;
    });

  const moveFolder: IFolderTreeModels["moveFolder"] = (id, parentId, index) =>
    getDatabase().$transaction(async (tx) => {
      const rows = await lockFolders(tx);
      const links = rows.map((row) => ({ ...row, name: "", position: 0 }));
      if (parentId && isSameOrDescendant(links, parentId, id)) return false;
      const folder = rows.find((row) => row.id === id);
      if (!folder) return false;
      await tx.$executeRaw`
        UPDATE ${folders} SET "parentId" = ${parentId}::uuid, "updatedAt" = ${new Date()}
        WHERE "id" = ${id}::uuid`;
      if (folder.parentId !== parentId)
        await writeOrder(tx, folders, await folderIdsIn(tx, folder.parentId));
      await writeOrder(tx, folders, insertAt(await folderIdsIn(tx, parentId), id, index));
      return true;
    });

  /** Points leaves to a folder, closing the gaps they leave; returns the ids found, in the order asked. */
  const placeLeaves = async (tx: FolderTreeTx, ids: string[], folderId: string | null) => {
    await config.lockLeaves?.(tx);
    const rows = await tx.$queryRaw<{ id: string; folderId: string | null }[]>`
      SELECT "id", "folderId" FROM ${leaves} WHERE "id" = ANY(${ids}::uuid[])`;
    const found = new Set(rows.map((row) => row.id));
    const moving = ids.filter((id) => found.has(id));
    if (moving.length === 0) return moving;
    await tx.$executeRaw`
      UPDATE ${leaves} SET "folderId" = ${folderId}::uuid${touch()} WHERE "id" = ANY(${moving}::uuid[])`;
    const sources = new Set(rows.map((row) => row.folderId).filter((id) => id !== folderId));
    for (const source of sources) await writeOrder(tx, leaves, await leafIdsIn(tx, source));
    return moving;
  };

  const moveLeaf: IFolderTree["moveLeaf"] = (id, folderId, index) =>
    getDatabase().$transaction(async (tx) => {
      const moved = await placeLeaves(tx, [id], folderId);
      if (moved.length === 0) return false;
      await writeOrder(tx, leaves, insertAt(await leafIdsIn(tx, folderId), id, index));
      return true;
    });

  const moveLeaves: IFolderTree["moveLeaves"] = (ids, folderId) =>
    getDatabase().$transaction(async (tx) => {
      const moved = await placeLeaves(tx, ids, folderId);
      const rest = (await leafIdsIn(tx, folderId)).filter((id) => !moved.includes(id));
      if (moved.length > 0) await writeOrder(tx, leaves, [...moved, ...rest]);
      return moved.length;
    });

  return {
    models: { list, findById, create, rename, remove, moveFolder },
    moveLeaf,
    moveLeaves,
  };
}
