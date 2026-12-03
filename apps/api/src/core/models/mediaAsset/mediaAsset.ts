import { getDatabase } from "@/core/services/database";
import { Prisma } from "@/generated/prisma/client";

import {
  IMAGE_ORDER_LOCK,
  IMAGE_USAGES_LIMIT,
  LINK_GRACE_SECONDS,
  UNIQUE_VIOLATION,
} from "./mediaAsset.constants";
import type {
  IMediaAsset,
  IMediaAssetModels,
  ImageUsageRow,
  LibraryImageRow,
} from "./mediaAsset.types";
import { toImageUsage, toLibraryImage } from "./mediaAsset.utils";

const ASSET_SELECT = {
  id: true,
  hash: true,
  key: true,
  thumbKey: true,
  displayKey: true,
  width: true,
  height: true,
  bytes: true,
  contentType: true,
} as const;

const USE_COUNTS = Prisma.sql`
  SELECT "key", COUNT(*) AS "total" FROM (
    SELECT "avatarKey" AS "key" FROM "characters" WHERE "avatarKey" LIKE 'media/%'
    UNION ALL SELECT "artKey" FROM "characters" WHERE "artKey" LIKE 'media/%'
    UNION ALL SELECT "figureKey" FROM "characters" WHERE "figureKey" LIKE 'media/%'
    UNION ALL SELECT "mapKey" FROM "arena_scenes" WHERE "mapKey" LIKE 'media/%'
    UNION ALL SELECT "imageKey" FROM "arena_tokens" WHERE "imageKey" LIKE 'media/%'
    UNION ALL SELECT "imageKey" FROM "journal_documents" WHERE "imageKey" LIKE 'media/%'
  ) AS "used" GROUP BY "key"`;

const LIBRARY_COLUMNS = Prisma.sql`
  a."id", a."name", a."folderId", a."position", a."key", a."displayKey", a."width", a."height", a."bytes",
  a."contentType", a."createdAt"`;

const RETURNED = Prisma.sql`"id", "hash", "key", "thumbKey", "displayKey", "width", "height", "bytes", "contentType"`;

const inFolder = (folderId: string | null) =>
  folderId ? Prisma.sql`"folderId" = ${folderId}::uuid` : Prisma.sql`"folderId" IS NULL`;

const findByKey: IMediaAssetModels["findByKey"] = (key) =>
  getDatabase().mediaAsset.findUnique({ where: { key }, select: ASSET_SELECT });

const findById: IMediaAssetModels["findById"] = (id) =>
  getDatabase().mediaAsset.findUnique({ where: { id }, select: ASSET_SELECT });

const create: IMediaAssetModels["create"] = async (asset, placement) => {
  try {
    return await getDatabase().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${IMAGE_ORDER_LOCK})`;
      const [top] = await tx.$queryRaw<{ first: number | null }[]>`
        SELECT MIN("position") AS "first" FROM "media_assets" WHERE ${inFolder(placement.folderId)}`;
      return tx.mediaAsset.create({
        data: {
          ...asset,
          name: placement.name,
          folderId: placement.folderId,
          position: (top?.first ?? 1) - 1,
          linkedAt: placement.linked ? new Date() : new Date(0),
        },
        select: ASSET_SELECT,
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION)
      return null;
    throw error;
  }
};

const countReferences: IMediaAssetModels["countReferences"] = async (key) => {
  const [row] = await getDatabase().$queryRaw<{ total: bigint }[]>`
    SELECT
      (SELECT COUNT(*) FROM "characters" WHERE "avatarKey" = ${key} OR "artKey" = ${key} OR "figureKey" = ${key}) +
      (SELECT COUNT(*) FROM "arena_scenes" WHERE "mapKey" = ${key}) +
      (SELECT COUNT(*) FROM "arena_tokens" WHERE "imageKey" = ${key}) +
      (SELECT COUNT(*) FROM "journal_documents" WHERE "imageKey" = ${key}) AS "total"`;
  return Number(row?.total ?? 0);
};

const linkByHash: IMediaAssetModels["linkByHash"] = async (hash) => {
  const [row] = await getDatabase().$queryRaw<IMediaAsset[]>`
    UPDATE "media_assets" SET "linkedAt" = NOW() WHERE "hash" = ${hash} RETURNING ${RETURNED}`;
  return row ?? null;
};

const link: IMediaAssetModels["link"] = async (id) => {
  const [row] = await getDatabase().$queryRaw<IMediaAsset[]>`
    UPDATE "media_assets" SET "linkedAt" = NOW() WHERE "id" = ${id}::uuid RETURNING ${RETURNED}`;
  return row ?? null;
};

const listLibrary: IMediaAssetModels["listLibrary"] = async () => {
  const rows = await getDatabase().$queryRaw<LibraryImageRow[]>`
    SELECT ${LIBRARY_COLUMNS}, COALESCE(u."total", 0) AS "usageCount"
    FROM "media_assets" a LEFT JOIN (${USE_COUNTS}) AS u ON u."key" = a."key"
    ORDER BY a."position" ASC, a."createdAt" DESC, a."id" ASC`;
  return rows.map(toLibraryImage);
};

const findImage: IMediaAssetModels["findImage"] = async (id) => {
  const [row] = await getDatabase().$queryRaw<Omit<LibraryImageRow, "usageCount">[]>`
    SELECT ${LIBRARY_COLUMNS} FROM "media_assets" a WHERE a."id" = ${id}::uuid`;
  return row ? toLibraryImage({ ...row, usageCount: await countReferences(row.key) }) : null;
};

const rename: IMediaAssetModels["rename"] = async (id, name) => {
  const { count } = await getDatabase().mediaAsset.updateMany({ where: { id }, data: { name } });
  return count === 1;
};

const listUsages: IMediaAssetModels["listUsages"] = async (key) => {
  const rows = await getDatabase().$queryRaw<ImageUsageRow[]>`
    SELECT * FROM (
      SELECT 'avatar' AS "kind", c."name" AS "owner", NULL AS "scene" FROM "characters" c WHERE c."avatarKey" = ${key}
      UNION ALL SELECT 'art', c."name", NULL FROM "characters" c WHERE c."artKey" = ${key}
      UNION ALL SELECT 'figure', c."name", NULL FROM "characters" c WHERE c."figureKey" = ${key}
      UNION ALL SELECT 'map', s."name", NULL FROM "arena_scenes" s WHERE s."mapKey" = ${key}
      UNION ALL SELECT 'token', COALESCE(t."name", c."name"), s."name"
        FROM "arena_tokens" t
        JOIN "arena_scenes" s ON s."id" = t."sceneId"
        LEFT JOIN "characters" c ON c."id" = t."characterId"
        WHERE t."imageKey" = ${key}
      UNION ALL SELECT 'journal', j."name", NULL FROM "journal_documents" j WHERE j."imageKey" = ${key}
    ) AS "uses" LIMIT ${IMAGE_USAGES_LIMIT}`;
  return rows.map(toImageUsage);
};

const removeUnused: IMediaAssetModels["removeUnused"] = async (id, key) => {
  const rows = await getDatabase().$queryRaw<{ id: string }[]>`
    DELETE FROM "media_assets" a
    WHERE a."id" = ${id}::uuid
      AND a."linkedAt" < NOW() - make_interval(secs => ${LINK_GRACE_SECONDS})
      AND NOT EXISTS (SELECT 1 FROM "characters" c WHERE c."avatarKey" = ${key} OR c."artKey" = ${key} OR c."figureKey" = ${key})
      AND NOT EXISTS (SELECT 1 FROM "arena_scenes" s WHERE s."mapKey" = ${key})
      AND NOT EXISTS (SELECT 1 FROM "arena_tokens" t WHERE t."imageKey" = ${key})
      AND NOT EXISTS (SELECT 1 FROM "journal_documents" j WHERE j."imageKey" = ${key})
    RETURNING a."id"`;
  return rows.length === 1;
};

const listMissingDisplay: IMediaAssetModels["listMissingDisplay"] = (minSide) =>
  getDatabase().$queryRaw<IMediaAsset[]>`
    SELECT ${RETURNED} FROM "media_assets"
    WHERE "displayKey" IS NULL AND "contentType" <> 'image/gif' AND GREATEST("width", "height") > ${minSide}
    ORDER BY "createdAt" ASC`;

const setDisplayKey: IMediaAssetModels["setDisplayKey"] = async (id, key) => {
  await getDatabase().mediaAsset.updateMany({ where: { id }, data: { displayKey: key } });
};

const listLegacyKeys: IMediaAssetModels["listLegacyKeys"] = async () => {
  const rows = await getDatabase().$queryRaw<{ key: string }[]>`
    SELECT DISTINCT "key" FROM (
      SELECT "avatarKey" AS "key" FROM "characters"
      UNION SELECT "artKey" FROM "characters"
      UNION SELECT "figureKey" FROM "characters"
      UNION SELECT "mapKey" FROM "arena_scenes"
      UNION SELECT "imageKey" FROM "arena_tokens"
      UNION SELECT "imageKey" FROM "journal_documents"
    ) AS used
    WHERE "key" IS NOT NULL AND "key" NOT LIKE 'media/%'`;
  return rows.map((row) => row.key);
};

const replaceKey: IMediaAssetModels["replaceKey"] = async (from, to) => {
  await getDatabase().$transaction([
    getDatabase()
      .$executeRaw`UPDATE "characters" SET "avatarKey" = ${to} WHERE "avatarKey" = ${from}`,
    getDatabase().$executeRaw`UPDATE "characters" SET "artKey" = ${to} WHERE "artKey" = ${from}`,
    getDatabase()
      .$executeRaw`UPDATE "characters" SET "figureKey" = ${to} WHERE "figureKey" = ${from}`,
    getDatabase().$executeRaw`UPDATE "arena_scenes" SET "mapKey" = ${to} WHERE "mapKey" = ${from}`,
    getDatabase()
      .$executeRaw`UPDATE "arena_tokens" SET "imageKey" = ${to} WHERE "imageKey" = ${from}`,
    getDatabase()
      .$executeRaw`UPDATE "journal_documents" SET "imageKey" = ${to} WHERE "imageKey" = ${from}`,
  ]);
};

export const mediaAssetModels: IMediaAssetModels = {
  findByKey,
  findById,
  link,
  create,
  countReferences,
  linkByHash,
  listLibrary,
  findImage,
  rename,
  listUsages,
  removeUnused,
  listMissingDisplay,
  setDisplayKey,
  listLegacyKeys,
  replaceKey,
};
