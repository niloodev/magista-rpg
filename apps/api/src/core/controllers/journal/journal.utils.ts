import {
  isErrorResult,
  type ControllerResult,
  type IJournalDocument,
  type IJournalRevealed,
  type IJournalSummary,
  type IRollResult,
} from "@magista/shared";

import type {
  IJournalAudience,
  IJournalRecordWithImage,
  IJournalSummaryRecord,
} from "@/core/models/journalDocument";

import { JOURNAL_CARD_AUTHOR, JOURNAL_CARD_SUBTITLES } from "./journal.constants";
import type { JournalError } from "./journal.errors";
import type { IJournalChange } from "./journal.types";

/**
 * A document in the tree: the GM also gets who sees it.
 */
export function toJournalSummary(record: IJournalSummaryRecord, isGm: boolean): IJournalSummary {
  return {
    id: record.id,
    name: record.name,
    folderId: record.folderId,
    position: record.position,
    thumbUrl: record.thumbUrl,
    ...(isGm ? { sharedWithAll: record.sharedWithAll, accountIds: record.accountIds } : {}),
  };
}

/**
 * A whole document: the GM notes only go to the GM.
 */
export function toJournalDocument(
  record: IJournalRecordWithImage,
  isGm: boolean,
): IJournalDocument {
  return {
    ...toJournalSummary(record, isGm),
    body: record.body,
    image: record.image,
    updatedAt: record.updatedAt,
    ...(isGm ? { gmNotes: record.gmNotes } : {}),
  };
}

/**
 * A change of one document for the accounts that saw it before or after (every player if it was or is shared
 * with all). `tree`: the change shows in the tree too (name, image or access), not only in the document.
 */
export function changeOf(
  documentId: string,
  tree: boolean,
  ...audiences: IJournalAudience[]
): IJournalChange {
  const target = { documentIds: [documentId], tree };
  if (audiences.some((audience) => audience.sharedWithAll))
    return { all: true, accountIds: [], ...target };
  return {
    all: false,
    accountIds: [...new Set(audiences.flatMap((entry) => entry.accountIds))],
    ...target,
  };
}

/**
 * Feed card of a reveal: the document's title and thumbnail, by the GM, without dice rows.
 */
export function journalCard(revealed: IJournalRevealed, id: string): IRollResult {
  return {
    id,
    kind: "journal",
    characterId: null,
    characterName: JOURNAL_CARD_AUTHOR,
    portraitUrl: null,
    rolledByGm: true,
    title: revealed.document.name,
    subtitle: JOURNAL_CARD_SUBTITLES[revealed.audience],
    rows: [],
    notes: [],
    createdAt: revealed.revealedAt,
    document: { documentId: revealed.document.id, thumbUrl: revealed.document.thumbUrl },
    ...(revealed.audience === "some" ? { restricted: true } : {}),
  };
}

/**
 * Adds who must hear about a change to the result of a folder action; errors pass through.
 */
export function withChange<T>(
  result: ControllerResult<T, JournalError>,
  change: IJournalChange,
): ControllerResult<{ value: T; change: IJournalChange }, JournalError> {
  if (isErrorResult(result)) return result;
  return { message: result.message, payload: { value: result.payload, change } };
}
