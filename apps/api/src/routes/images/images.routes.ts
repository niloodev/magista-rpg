import { isErrorResult } from "@magista/shared";
import { Router } from "express";

import { imageLibraryController, imageLibraryErrors } from "@/core/controllers/imageLibrary";
import { requireAuth } from "@/middlewares";
import { broadcastImagesChanged } from "@/realtime";

import { sendResult, viewerOf, type AuthedResponse } from "@/routes/routes.utils";
import { IMAGE_LIBRARY_ERROR_STATUS } from "./images.routes.constants";
import { readLibraryUpload } from "./images.routes.utils";

export const imageRoutes = Router();

imageRoutes.use(requireAuth);

imageRoutes.get("/", async (_req, res: AuthedResponse) => {
  sendResult(res, await imageLibraryController.list(viewerOf(res)), IMAGE_LIBRARY_ERROR_STATUS);
});

imageRoutes.put("/", async (req, res: AuthedResponse) => {
  const viewer = viewerOf(res);
  if (viewer.role !== "GM") {
    sendResult(res, { error: imageLibraryErrors.gmOnly }, IMAGE_LIBRARY_ERROR_STATUS);
    return;
  }
  const upload = await readLibraryUpload(req, res);
  if ("error" in upload) {
    sendResult(res, upload, IMAGE_LIBRARY_ERROR_STATUS);
    return;
  }
  const result = await imageLibraryController.upload(viewer, {
    file: upload.file,
    fileName: upload.fileName,
    folderId: req.query.folderId,
  });
  if (sendResult(res, result, IMAGE_LIBRARY_ERROR_STATUS, 201)) broadcastImagesChanged();
});

imageRoutes.post("/move-many", async (req, res: AuthedResponse) => {
  const result = await imageLibraryController.moveMany(viewerOf(res), req.body);
  if (sendResult(res, result, IMAGE_LIBRARY_ERROR_STATUS)) broadcastImagesChanged();
});

imageRoutes.post("/move", async (req, res: AuthedResponse) => {
  const result = await imageLibraryController.move(viewerOf(res), req.body);
  sendResult(res, result, IMAGE_LIBRARY_ERROR_STATUS);
  if (!isErrorResult(result)) broadcastImagesChanged();
});

imageRoutes.post("/folders", async (req, res: AuthedResponse) => {
  const result = await imageLibraryController.createFolder(viewerOf(res), req.body);
  if (sendResult(res, result, IMAGE_LIBRARY_ERROR_STATUS, 201)) broadcastImagesChanged();
});

imageRoutes.patch("/folders/:id", async (req, res: AuthedResponse) => {
  const result = await imageLibraryController.renameFolder(
    viewerOf(res),
    req.params.id ?? "",
    req.body,
  );
  if (sendResult(res, result, IMAGE_LIBRARY_ERROR_STATUS)) broadcastImagesChanged();
});

imageRoutes.delete("/folders/:id", async (req, res: AuthedResponse) => {
  const result = await imageLibraryController.deleteFolder(viewerOf(res), req.params.id ?? "");
  if (sendResult(res, result, IMAGE_LIBRARY_ERROR_STATUS)) broadcastImagesChanged();
});

imageRoutes.get("/:id/usages", async (req, res: AuthedResponse) => {
  const result = await imageLibraryController.usages(viewerOf(res), req.params.id ?? "");
  sendResult(res, result, IMAGE_LIBRARY_ERROR_STATUS);
});

imageRoutes.patch("/:id", async (req, res: AuthedResponse) => {
  const result = await imageLibraryController.rename(viewerOf(res), req.params.id ?? "", req.body);
  if (sendResult(res, result, IMAGE_LIBRARY_ERROR_STATUS)) broadcastImagesChanged();
});

imageRoutes.delete("/:id", async (req, res: AuthedResponse) => {
  const result = await imageLibraryController.remove(viewerOf(res), req.params.id ?? "");
  if (sendResult(res, result, IMAGE_LIBRARY_ERROR_STATUS)) broadcastImagesChanged();
});
