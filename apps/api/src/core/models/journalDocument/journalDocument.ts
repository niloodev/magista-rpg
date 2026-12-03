import { getDatabase } from "@/core/services/database";
import type { Prisma } from "@/generated/prisma/client";

import { DOCUMENT_ORDER, DOCUMENT_SELECT, SUMMARY_SELECT } from "./journalDocument.constants";
import type { IJournalDocumentModels } from "./journalDocument.types";
import {
  audienceOf,
  toJournalRecord,
  toJournalSummaryRecord,
  withImage,
} from "./journalDocument.utils";

type Tx = Prisma.TransactionClient;

const imageAssetOf = async (tx: Tx, key: string | null) =>
  key
    ? tx.mediaAsset.findUnique({
        where: { key },
        select: { displayKey: true, width: true, height: true },
      })
    : null;

const lockDocument = async (tx: Tx, id: string) => {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "journal_documents" WHERE "id" = ${id}::uuid FOR UPDATE`;
  if (rows.length === 0) return null;
  return toJournalRecord(
    await tx.journalDocument.findUniqueOrThrow({ where: { id }, select: DOCUMENT_SELECT }),
  );
};

const list: IJournalDocumentModels["list"] = async () => {
  const rows = await getDatabase().journalDocument.findMany({
    select: SUMMARY_SELECT,
    orderBy: DOCUMENT_ORDER,
  });
  return rows.map(toJournalSummaryRecord);
};

const listVisibleFor: IJournalDocumentModels["listVisibleFor"] = async (accountId) => {
  const rows = await getDatabase().journalDocument.findMany({
    where: { OR: [{ sharedWithAll: true }, { access: { some: { accountId } } }] },
    select: SUMMARY_SELECT,
    orderBy: DOCUMENT_ORDER,
  });
  return rows.map(toJournalSummaryRecord);
};

const exists: IJournalDocumentModels["exists"] = async (id) =>
  (await getDatabase().journalDocument.count({ where: { id } })) === 1;

const findById: IJournalDocumentModels["findById"] = async (id) => {
  const database = getDatabase();
  const row = await database.journalDocument.findUnique({ where: { id }, select: DOCUMENT_SELECT });
  if (!row) return null;
  return withImage(toJournalRecord(row), await imageAssetOf(database, row.imageKey));
};

const create: IJournalDocumentModels["create"] = async ({ name, folderId, body, gmNotes }) => {
  const row = await getDatabase().$transaction(async (tx) => {
    const last = await tx.journalDocument.aggregate({
      where: { folderId },
      _max: { position: true },
    });
    return tx.journalDocument.create({
      data: { name, folderId, body, gmNotes, position: (last._max.position ?? -1) + 1 },
      select: DOCUMENT_SELECT,
    });
  });
  return toJournalRecord(row);
};

const update: IJournalDocumentModels["update"] = async (id, patch) => {
  const { count } = await getDatabase().journalDocument.updateMany({ where: { id }, data: patch });
  if (count !== 1) return null;
  const row = await getDatabase().journalDocument.findUnique({
    where: { id },
    select: DOCUMENT_SELECT,
  });
  return row ? toJournalRecord(row) : null;
};

const setImageKey: IJournalDocumentModels["setImageKey"] = async (id, key) =>
  getDatabase().$transaction(async (tx) => {
    const locked = await lockDocument(tx, id);
    if (!locked) return null;
    const row = await tx.journalDocument.update({
      where: { id },
      data: { imageKey: key },
      select: DOCUMENT_SELECT,
    });
    return { document: toJournalRecord(row), previousKey: locked.imageKey };
  });

const remove: IJournalDocumentModels["remove"] = async (id) =>
  getDatabase().$transaction(async (tx) => {
    const locked = await lockDocument(tx, id);
    if (!locked) return null;
    await tx.journalDocument.delete({ where: { id } });
    return { ...audienceOf(locked), imageKey: locked.imageKey };
  });

const setAccess: IJournalDocumentModels["setAccess"] = async (id, all, accountIds) =>
  getDatabase().$transaction(async (tx) => {
    const locked = await lockDocument(tx, id);
    if (!locked) return null;
    await tx.journalAccess.deleteMany({
      where: { documentId: id, accountId: { notIn: accountIds } },
    });
    await tx.journalAccess.createMany({
      data: accountIds.map((accountId) => ({ documentId: id, accountId })),
      skipDuplicates: true,
    });
    const row = await tx.journalDocument.update({
      where: { id },
      data: { sharedWithAll: all },
      select: DOCUMENT_SELECT,
    });
    return { document: toJournalRecord(row), previous: audienceOf(locked) };
  });

const grant: IJournalDocumentModels["grant"] = async (id, accountIds) =>
  getDatabase().$transaction(async (tx) => {
    const locked = await lockDocument(tx, id);
    if (!locked) return null;
    if (accountIds)
      await tx.journalAccess.createMany({
        data: accountIds.map((accountId) => ({ documentId: id, accountId })),
        skipDuplicates: true,
      });
    const row = await tx.journalDocument.update({
      where: { id },
      data: accountIds ? {} : { sharedWithAll: true },
      select: DOCUMENT_SELECT,
    });
    const document = withImage(toJournalRecord(row), await imageAssetOf(tx, row.imageKey));
    return { document, previous: audienceOf(locked) };
  });

export const journalDocumentModels: IJournalDocumentModels = {
  list,
  listVisibleFor,
  findById,
  exists,
  create,
  update,
  setImageKey,
  remove,
  setAccess,
  grant,
};
