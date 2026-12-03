import { mediaUrlOf, thumbUrlOf } from "@/core/services/media";

import type {
  IJournalAudience,
  IJournalDocumentRow,
  IJournalRecord,
  IJournalRecordWithImage,
  IJournalSummaryRecord,
  IJournalSummaryRow,
} from "./journalDocument.types";

/**
 * Maps a stored document as the tree lists it (no text) to its record.
 */
export function toJournalSummaryRecord(row: IJournalSummaryRow): IJournalSummaryRecord {
  return {
    id: row.id,
    name: row.name,
    folderId: row.folderId,
    position: row.position,
    imageKey: row.imageKey,
    thumbUrl: thumbUrlOf(row.imageKey),
    sharedWithAll: row.sharedWithAll,
    accountIds: row.access.map((entry) => entry.accountId),
  };
}

/**
 * Maps a stored document (with its access rows) to the record the controller works with.
 */
export function toJournalRecord(row: IJournalDocumentRow): IJournalRecord {
  return {
    id: row.id,
    name: row.name,
    folderId: row.folderId,
    position: row.position,
    imageKey: row.imageKey,
    thumbUrl: thumbUrlOf(row.imageKey),
    body: row.body,
    gmNotes: row.gmNotes,
    sharedWithAll: row.sharedWithAll,
    accountIds: row.access.map((entry) => entry.accountId),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Adds the measured image (its sizes and lighter version come from the library asset) to a record.
 */
export function withImage(
  record: IJournalRecord,
  asset: { displayKey: string | null; width: number; height: number } | null,
): IJournalRecordWithImage {
  const url = mediaUrlOf(record.imageKey);
  return {
    ...record,
    image:
      url && asset
        ? {
            url,
            thumbUrl: record.thumbUrl,
            displayUrl: mediaUrlOf(asset.displayKey),
            width: asset.width,
            height: asset.height,
          }
        : null,
  };
}

/**
 * Who sees a document right now.
 */
export function audienceOf(record: IJournalAudience): IJournalAudience {
  return { sharedWithAll: record.sharedWithAll, accountIds: [...record.accountIds] };
}
