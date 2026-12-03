import {
  isErrorResult,
  type ControllerResult,
  type IAccount,
  type ICreateJournalDocumentInput,
  type IFolder,
  type IJournalDocument,
  type IJournalLibrary,
  type IJournalRevealed,
  type IJournalRevealRequest,
  type IMoveJournalItemInput,
  type ISetJournalAccessInput,
  type IUpdateJournalDocumentInput,
} from "@magista/shared";

import { apiRequest } from "@/core/services/http";
import type { TableSocket } from "@/core/services/socket";
import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import { TABLE_ACK_TIMEOUT_MS } from "@/modules/table/table.constants";

/**
 * The journal this account sees (the GM's has every document and who sees each one).
 */
export function fetchJournal(): Promise<ControllerResult<IJournalLibrary>> {
  return apiRequest<IJournalLibrary>("/journal");
}

export function fetchJournalDocument(id: string): Promise<ControllerResult<IJournalDocument>> {
  return apiRequest<IJournalDocument>(`/journal/${id}`);
}

export function createJournalDocument(
  input: ICreateJournalDocumentInput,
): Promise<ControllerResult<IJournalDocument>> {
  return apiRequest<IJournalDocument>("/journal", { method: "POST", body: input });
}

export function updateJournalDocument(
  id: string,
  input: IUpdateJournalDocumentInput,
): Promise<ControllerResult<IJournalDocument>> {
  return apiRequest<IJournalDocument>(`/journal/${id}`, { method: "PATCH", body: input });
}

/**
 * Points a document to an image of the library.
 */
export function setJournalImage(
  id: string,
  assetId: string,
): Promise<ControllerResult<IJournalDocument>> {
  return apiRequest<IJournalDocument>(`/journal/${id}/image/asset`, {
    method: "PUT",
    body: { assetId },
  });
}

export function clearJournalImage(id: string): Promise<ControllerResult<IJournalDocument>> {
  return apiRequest<IJournalDocument>(`/journal/${id}/image`, { method: "DELETE" });
}

export function setJournalAccess(
  id: string,
  input: ISetJournalAccessInput,
): Promise<ControllerResult<IJournalDocument>> {
  return apiRequest<IJournalDocument>(`/journal/${id}/access`, { method: "PUT", body: input });
}

export function deleteJournalDocument(id: string): Promise<ControllerResult<unknown>> {
  return apiRequest(`/journal/${id}`, { method: "DELETE" });
}

export function moveJournalItem(move: IMoveJournalItemInput): Promise<ControllerResult<unknown>> {
  return apiRequest("/journal/move", { method: "POST", body: move });
}

export function createJournalFolder(
  name: string,
  parentId: string | null,
): Promise<ControllerResult<IFolder>> {
  return apiRequest<IFolder>("/journal/folders", { method: "POST", body: { name, parentId } });
}

export function renameJournalFolder(id: string, name: string): Promise<ControllerResult<IFolder>> {
  return apiRequest<IFolder>(`/journal/folders/${id}`, { method: "PATCH", body: { name } });
}

export function deleteJournalFolder(id: string): Promise<ControllerResult<unknown>> {
  return apiRequest(`/journal/folders/${id}`, { method: "DELETE" });
}

/**
 * Accounts of the table (GM), to choose the players who see a document.
 */
export function fetchJournalAccounts(): Promise<ControllerResult<IAccount[]>> {
  return apiRequest<IAccount[]>("/accounts");
}

/**
 * Reveals a document to the table or to chosen players (GM), granting them access; each of them opens it
 * through `journal:open`.
 */
export async function revealJournalDocument(
  socket: TableSocket | null,
  request: IJournalRevealRequest,
): Promise<{ ok: true; revealed: IJournalRevealed } | { ok: false; error: string }> {
  if (!socket?.connected) return { ok: false, error: JOURNAL_TEXTS.offline };
  try {
    const result = await socket
      .timeout(TABLE_ACK_TIMEOUT_MS)
      .emitWithAck("journal:reveal", request);
    return isErrorResult(result)
      ? { ok: false, error: result.error }
      : { ok: true, revealed: result.payload };
  } catch {
    return { ok: false, error: JOURNAL_TEXTS.offline };
  }
}
