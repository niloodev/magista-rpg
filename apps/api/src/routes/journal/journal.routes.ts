import { Router } from "express";

import { journalController } from "@/core/controllers/journal";
import { requireAuth } from "@/middlewares";
import { restrictJournalCards } from "@/realtime";
import { sendResult, viewerOf, type AuthedResponse } from "@/routes/routes.utils";

import { JOURNAL_ERROR_STATUS } from "./journal.routes.constants";
import { sendJournalChange } from "./journal.routes.utils";

export const journalRoutes = Router();

journalRoutes.use(requireAuth);

journalRoutes.get("/", async (_req, res: AuthedResponse) => {
  sendResult(res, await journalController.list(viewerOf(res)), JOURNAL_ERROR_STATUS);
});

journalRoutes.post("/", async (req, res: AuthedResponse) => {
  sendJournalChange(res, await journalController.create(viewerOf(res), req.body), 201);
});

journalRoutes.post("/move", async (req, res: AuthedResponse) => {
  sendJournalChange(res, await journalController.move(viewerOf(res), req.body));
});

journalRoutes.post("/folders", async (req, res: AuthedResponse) => {
  sendJournalChange(res, await journalController.createFolder(viewerOf(res), req.body), 201);
});

journalRoutes.patch("/folders/:id", async (req, res: AuthedResponse) => {
  const result = await journalController.renameFolder(viewerOf(res), req.params.id ?? "", req.body);
  sendJournalChange(res, result);
});

journalRoutes.delete("/folders/:id", async (req, res: AuthedResponse) => {
  sendJournalChange(res, await journalController.deleteFolder(viewerOf(res), req.params.id ?? ""));
});

journalRoutes.get("/:id", async (req, res: AuthedResponse) => {
  sendResult(
    res,
    await journalController.get(viewerOf(res), req.params.id ?? ""),
    JOURNAL_ERROR_STATUS,
  );
});

journalRoutes.patch("/:id", async (req, res: AuthedResponse) => {
  sendJournalChange(
    res,
    await journalController.update(viewerOf(res), req.params.id ?? "", req.body),
  );
});

journalRoutes.delete("/:id", async (req, res: AuthedResponse) => {
  const removed = sendJournalChange(
    res,
    await journalController.remove(viewerOf(res), req.params.id ?? ""),
  );
  if (removed) restrictJournalCards(removed.id, null);
});

journalRoutes.put("/:id/image/asset", async (req, res: AuthedResponse) => {
  const result = await journalController.setImageFromAsset(
    viewerOf(res),
    req.params.id ?? "",
    req.body,
  );
  sendJournalChange(res, result);
});

journalRoutes.delete("/:id/image", async (req, res: AuthedResponse) => {
  sendJournalChange(res, await journalController.removeImage(viewerOf(res), req.params.id ?? ""));
});

journalRoutes.put("/:id/access", async (req, res: AuthedResponse) => {
  const result = await journalController.setAccess(viewerOf(res), req.params.id ?? "", req.body);
  const document = sendJournalChange(res, result);
  if (document)
    restrictJournalCards(document.id, {
      all: document.sharedWithAll ?? false,
      accountIds: document.accountIds ?? [],
    });
});
