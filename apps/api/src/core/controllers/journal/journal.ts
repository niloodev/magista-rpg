import { randomUUID } from "node:crypto";

import {
  createJournalDocumentInputSchema,
  imageFitsUse,
  journalIdSchema,
  journalRevealSchema,
  moveJournalItemInputSchema,
  setJournalAccessInputSchema,
  updateJournalDocumentInputSchema,
  useImageInputSchema,
  visibleJournalFolders,
  canSeeJournalDocument,
} from "@magista/shared";

import { imageAssets } from "@/core/controllers/mediaAsset";
import { accountModels } from "@/core/models/account";
import { journalDocumentModels } from "@/core/models/journalDocument";
import { journalFolderModels } from "@/core/models/journalFolder";

import { createFolderActions } from "../folderActions";
import { GM_ONLY_CHANGE, TABLE_CHANGE } from "./journal.constants";
import { journalErrors } from "./journal.errors";
import type { IJournalController, IJournalControllerDeps } from "./journal.types";
import {
  changeOf,
  journalCard,
  toJournalDocument,
  toJournalSummary,
  withChange,
} from "./journal.utils";

/**
 * Builds the journal controller: documents the players find during the session, in folders. The GM writes and
 * organizes everything and chooses who sees each document (every player or some accounts); revealing a
 * document opens it for the chosen players and grants them access. A player only reads what they see, never
 * the GM notes, and only the folders that hold something visible to them.
 */
export function createJournalController({
  documents,
  folders,
  accounts,
  assets,
  createId,
  now,
}: IJournalControllerDeps): IJournalController {
  const failed = (action: string, error: unknown) => {
    console.error(`journal ${action} failed:`, error);
    return { error: journalErrors.unexpected };
  };

  const isId = (value: unknown): value is string => journalIdSchema.safeParse(value).success;

  const validPlayers = async (ids: string[]) =>
    ids.length === 0 || (await accounts.countPlayersByIds(ids)) === ids.length;

  const releaseImage = (key: string | null) =>
    assets.release(key).catch((error: unknown) => {
      console.error("journal image release failed:", error);
    });

  const list: IJournalController["list"] = async (viewer) => {
    try {
      if (viewer.role === "GM") {
        const [all, folderList] = await Promise.all([documents.list(), folders.list()]);
        return {
          message: "Jornal carregado",
          payload: {
            folders: folderList,
            documents: all.map((record) => toJournalSummary(record, true)),
          },
        };
      }
      const [visible, folderList] = await Promise.all([
        documents.listVisibleFor(viewer.accountId),
        folders.list(),
      ]);
      return {
        message: "Jornal carregado",
        payload: {
          folders: visibleJournalFolders(folderList, visible),
          documents: visible.map((record) => toJournalSummary(record, false)),
        },
      };
    } catch (error) {
      return failed("list", error);
    }
  };

  const get: IJournalController["get"] = async (viewer, id) => {
    if (!isId(id)) return { error: journalErrors.documentNotFound };
    try {
      const record = await documents.findById(id);
      const isGm = viewer.role === "GM";
      if (!record || (!isGm && !canSeeJournalDocument(record, viewer.accountId)))
        return { error: journalErrors.documentNotFound };
      return { message: "Documento carregado", payload: toJournalDocument(record, isGm) };
    } catch (error) {
      return failed("get", error);
    }
  };

  const readForGm = async (id: string) => {
    const record = await documents.findById(id);
    return record ? toJournalDocument(record, true) : null;
  };

  const create: IJournalController["create"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: journalErrors.gmOnly };
    const parsed = createJournalDocumentInputSchema.safeParse(input);
    if (!parsed.success) return { error: journalErrors.invalidDocument };
    try {
      if (parsed.data.folderId && !(await folders.findById(parsed.data.folderId)))
        return { error: journalErrors.folderNotFound };
      const created = await documents.create(parsed.data);
      const value = await readForGm(created.id);
      if (!value) return { error: journalErrors.documentNotFound };
      return {
        message: "Documento criado",
        payload: { value, change: { ...GM_ONLY_CHANGE, documentIds: [value.id] } },
      };
    } catch (error) {
      return failed("create", error);
    }
  };

  const update: IJournalController["update"] = async (viewer, id, input) => {
    if (viewer.role !== "GM") return { error: journalErrors.gmOnly };
    if (!isId(id)) return { error: journalErrors.documentNotFound };
    const parsed = updateJournalDocumentInputSchema.safeParse(input);
    if (!parsed.success) return { error: journalErrors.invalidDocument };
    try {
      const updated = await documents.update(id, parsed.data);
      if (!updated) return { error: journalErrors.documentNotFound };
      const value = await readForGm(id);
      if (!value) return { error: journalErrors.documentNotFound };
      const renamed = parsed.data.name !== undefined;
      return {
        message: "Documento salvo",
        payload: { value, change: changeOf(id, renamed, updated) },
      };
    } catch (error) {
      return failed("update", error);
    }
  };

  const setImageFromAsset: IJournalController["setImageFromAsset"] = async (viewer, id, input) => {
    if (viewer.role !== "GM") return { error: journalErrors.gmOnly };
    if (!isId(id)) return { error: journalErrors.documentNotFound };
    const parsed = useImageInputSchema.safeParse(input);
    if (!parsed.success) return { error: journalErrors.imageNotFound };
    try {
      if (!(await documents.exists(id))) return { error: journalErrors.documentNotFound };
      const asset = await assets.link(parsed.data.assetId);
      if (!asset) return { error: journalErrors.imageNotFound };
      if (!imageFitsUse(asset, "journal")) return { error: journalErrors.imageTooBig };
      const changed = await documents.setImageKey(id, asset.key);
      if (!changed) return { error: journalErrors.documentNotFound };
      if (changed.previousKey && changed.previousKey !== asset.key)
        await releaseImage(changed.previousKey);
      const value = await readForGm(id);
      if (!value) return { error: journalErrors.documentNotFound };
      return {
        message: "Imagem do documento salva",
        payload: { value, change: changeOf(id, true, changed.document) },
      };
    } catch (error) {
      return failed("setImageFromAsset", error);
    }
  };

  const removeImage: IJournalController["removeImage"] = async (viewer, id) => {
    if (viewer.role !== "GM") return { error: journalErrors.gmOnly };
    if (!isId(id)) return { error: journalErrors.documentNotFound };
    try {
      const changed = await documents.setImageKey(id, null);
      if (!changed) return { error: journalErrors.documentNotFound };
      await releaseImage(changed.previousKey);
      const value = await readForGm(id);
      if (!value) return { error: journalErrors.documentNotFound };
      return {
        message: "Imagem do documento removida",
        payload: { value, change: changeOf(id, true, changed.document) },
      };
    } catch (error) {
      return failed("removeImage", error);
    }
  };

  const setAccess: IJournalController["setAccess"] = async (viewer, id, input) => {
    if (viewer.role !== "GM") return { error: journalErrors.gmOnly };
    if (!isId(id)) return { error: journalErrors.documentNotFound };
    const parsed = setJournalAccessInputSchema.safeParse(input);
    if (!parsed.success) return { error: journalErrors.invalidAccess };
    const accountIds = [...new Set(parsed.data.accountIds)];
    try {
      if (!(await validPlayers(accountIds))) return { error: journalErrors.invalidAccess };
      const changed = await documents.setAccess(id, parsed.data.all, accountIds);
      if (!changed) return { error: journalErrors.documentNotFound };
      const value = await readForGm(id);
      if (!value) return { error: journalErrors.documentNotFound };
      return {
        message: "Acesso salvo",
        payload: { value, change: changeOf(id, true, changed.previous, changed.document) },
      };
    } catch (error) {
      return failed("setAccess", error);
    }
  };

  const remove: IJournalController["remove"] = async (viewer, id) => {
    if (viewer.role !== "GM") return { error: journalErrors.gmOnly };
    if (!isId(id)) return { error: journalErrors.documentNotFound };
    try {
      const removed = await documents.remove(id);
      if (!removed) return { error: journalErrors.documentNotFound };
      await releaseImage(removed.imageKey);
      return {
        message: "Documento excluído",
        payload: { value: { id }, change: changeOf(id, true, removed) },
      };
    } catch (error) {
      return failed("remove", error);
    }
  };

  const reveal: IJournalController["reveal"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: journalErrors.gmOnly };
    const parsed = journalRevealSchema.safeParse(input);
    if (!parsed.success) return { error: journalErrors.invalidReveal };
    const accountIds = parsed.data.accountIds ? [...new Set(parsed.data.accountIds)] : null;
    try {
      if (accountIds && !(await validPlayers(accountIds)))
        return { error: journalErrors.invalidAccess };
      const granted = await documents.grant(parsed.data.documentId, accountIds);
      if (!granted) return { error: journalErrors.documentNotFound };
      const revealed = {
        document: toJournalDocument(granted.document, false),
        audience: accountIds ? ("some" as const) : ("table" as const),
        revealedAt: now().toISOString(),
      };
      return {
        message: "Documento revelado",
        payload: {
          revealed,
          accountIds,
          card: journalCard(revealed, createId()),
          change: changeOf(parsed.data.documentId, true, granted.previous, granted.document),
        },
      };
    } catch (error) {
      return failed("reveal", error);
    }
  };

  const folderActions = createFolderActions({
    folders,
    errors: { ...journalErrors, invalidName: journalErrors.invalidFolderName },
    moveSchema: moveJournalItemInputSchema,
    moveLeaf: async (id, parentId, index) => {
      if (!(await documents.exists(id))) return journalErrors.documentNotFound;
      await folders.moveDocument(id, parentId, index);
      return null;
    },
    failed,
  });

  const createFolder: IJournalController["createFolder"] = async (viewer, input) =>
    withChange(await folderActions.createFolder(viewer, input), GM_ONLY_CHANGE);

  const renameFolder: IJournalController["renameFolder"] = async (viewer, id, input) =>
    withChange(await folderActions.renameFolder(viewer, id, input), TABLE_CHANGE);

  const deleteFolder: IJournalController["deleteFolder"] = async (viewer, id) =>
    withChange(await folderActions.deleteFolder(viewer, id), TABLE_CHANGE);

  const move: IJournalController["move"] = async (viewer, input) =>
    withChange(await folderActions.moveItem(viewer, input), TABLE_CHANGE);

  return {
    list,
    get,
    create,
    update,
    setImageFromAsset,
    removeImage,
    setAccess,
    remove,
    move,
    createFolder,
    renameFolder,
    deleteFolder,
    reveal,
  };
}

export const journalController = createJournalController({
  documents: journalDocumentModels,
  folders: journalFolderModels,
  accounts: accountModels,
  assets: imageAssets,
  createId: randomUUID,
  now: () => new Date(),
});
