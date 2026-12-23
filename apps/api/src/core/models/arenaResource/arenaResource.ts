import { sheetResourceOf, type ArenaResourceKey } from "@magista/shared";

import { toCharacter, WITHOUT_LEGACY } from "@/core/models/character";
import { getDatabase } from "@/core/services/database";
import { Prisma } from "@/generated/prisma/client";

import { NPC_RESOURCE_COLUMNS } from "./arenaResource.constants";
import type { IArenaResourceModels, ResourceChange } from "./arenaResource.types";

type Tx = Prisma.TransactionClient;

const uuidList = (ids: string[]) => Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`));

const currentValues = (updates: { id: string; current: number | null }[]) =>
  Prisma.join(updates.map(({ id, current }) => Prisma.sql`(${id}::uuid, ${current}::int)`));

async function changeNpcs(
  tx: Tx,
  ids: string[],
  resource: ArenaResourceKey,
  change: ResourceChange,
): Promise<string[]> {
  if (ids.length === 0) return [];
  const columns = NPC_RESOURCE_COLUMNS[resource];
  const rows = await tx.$queryRaw<{ id: string; current: number | null; max: number | null }[]>`
    SELECT "id", ${Prisma.raw(`"${columns.current}"`)} AS "current", ${Prisma.raw(`"${columns.max}"`)} AS "max"
    FROM "arena_tokens"
    WHERE "id" IN (${uuidList(ids)}) AND "characterId" IS NULL
    ORDER BY "id" FOR UPDATE`;
  const updates = rows.flatMap((row) => {
    const next = change({ current: row.current, max: row.max });
    return next ? [{ id: row.id, current: next.current }] : [];
  });
  if (updates.length === 0) return [];
  await tx.$executeRaw`
    UPDATE "arena_tokens" t SET ${Prisma.raw(`"${columns.current}"`)} = v."current", "updatedAt" = ${new Date()}
    FROM (VALUES ${currentValues(updates)}) AS v("id", "current")
    WHERE t."id" = v."id"`;
  return updates.map((update) => update.id);
}

async function changeSheets(
  tx: Tx,
  ids: string[],
  resource: ArenaResourceKey,
  change: ResourceChange,
) {
  if (ids.length === 0) return [];
  const rows = await tx.$queryRaw<{ id: string; resources: unknown; updatedAt: Date }[]>`
    SELECT "id", "sheet" -> 'resources' AS "resources", "updatedAt" FROM "characters"
    WHERE "id" IN (${uuidList(ids)})
    ORDER BY "id" FOR UPDATE`;
  const updates = rows.flatMap((row) => {
    const next = change(sheetResourceOf(row.resources, resource));
    return next ? [{ id: row.id, current: next.current }] : [];
  });
  if (updates.length === 0) return [];
  const path = `{resources,${resource},current}`;
  await tx.$executeRaw`
    UPDATE "characters" c
    SET "sheet" = jsonb_set(c."sheet", ${path}::text[], COALESCE(to_jsonb(v."current"), 'null'::jsonb)),
      "updatedAt" = ${new Date()}
    FROM (VALUES ${currentValues(updates)}) AS v("id", "current")
    WHERE c."id" = v."id"`;
  const previous = new Map(rows.map((row) => [row.id, row.updatedAt]));
  const changed = await tx.character.findMany({
    where: { id: { in: updates.map((update) => update.id) } },
    omit: WITHOUT_LEGACY,
  });
  return changed.map((row) => ({ row, previousUpdatedAt: previous.get(row.id) ?? row.updatedAt }));
}

const change: IArenaResourceModels["change"] = async (targets, resource, apply) => {
  const { npcIds, sheets } = await getDatabase().$transaction(async (tx) => ({
    npcIds: await changeNpcs(tx, targets.npcIds, resource, apply),
    sheets: await changeSheets(tx, targets.characterIds, resource, apply),
  }));
  return {
    npcIds,
    sheets: sheets.map(({ row, previousUpdatedAt }) => ({
      character: toCharacter(row),
      previousUpdatedAt: previousUpdatedAt.toISOString(),
    })),
  };
};

export const arenaResourceModels: IArenaResourceModels = { change };
