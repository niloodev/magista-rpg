import {
  IMAGE_LIBRARY_FIELD,
  type ControllerResult,
  type IFolder,
  type IImageLibrary,
  type IImageUploadResult,
  type IImageUsage,
  type ILibraryImage,
  type IMoveImageLibraryItemInput,
} from "@magista/shared";

import { apiRequest, apiUpload } from "@/core/services/http";

/**
 * Every image of the library with its folders (GM only).
 */
export function fetchImageLibrary(): Promise<ControllerResult<IImageLibrary>> {
  return apiRequest<IImageLibrary>("/images");
}

/**
 * Sends one file to a library folder (null is the root), reporting the upload progress.
 */
export function uploadLibraryImage(
  file: File,
  folderId: string | null,
  onProgress?: (progress: number) => void,
  signal?: AbortSignal,
): Promise<ControllerResult<IImageUploadResult>> {
  const formData = new FormData();
  formData.append(IMAGE_LIBRARY_FIELD, file);
  const query = folderId ? `?folderId=${encodeURIComponent(folderId)}` : "";
  return apiUpload<IImageUploadResult>(`/images${query}`, formData, {
    method: "PUT",
    onProgress,
    signal,
  });
}

export function renameLibraryImage(
  imageId: string,
  name: string,
): Promise<ControllerResult<ILibraryImage>> {
  return apiRequest<ILibraryImage>(`/images/${imageId}`, { method: "PATCH", body: { name } });
}

/**
 * Sheets, scenes and tokens that use an image.
 */
export function fetchImageUsages(imageId: string): Promise<ControllerResult<IImageUsage[]>> {
  return apiRequest<IImageUsage[]>(`/images/${imageId}/usages`);
}

/**
 * Deletes an image nothing uses (the API refuses one in use).
 */
export function deleteLibraryImage(imageId: string): Promise<ControllerResult<unknown>> {
  return apiRequest(`/images/${imageId}`, { method: "DELETE" });
}

/**
 * Moves several images to the top of a folder (null is the root) in one request.
 */
export function moveLibraryImages(
  ids: string[],
  folderId: string | null,
): Promise<ControllerResult<{ moved: number }>> {
  return apiRequest<{ moved: number }>("/images/move-many", {
    method: "POST",
    body: { ids, folderId },
  });
}

export function moveImageLibraryItem(
  move: IMoveImageLibraryItemInput,
): Promise<ControllerResult<unknown>> {
  return apiRequest("/images/move", { method: "POST", body: move });
}

export function createImageFolder(
  name: string,
  parentId: string | null,
): Promise<ControllerResult<IFolder>> {
  return apiRequest<IFolder>("/images/folders", { method: "POST", body: { name, parentId } });
}

export function renameImageFolder(
  folderId: string,
  name: string,
): Promise<ControllerResult<unknown>> {
  return apiRequest(`/images/folders/${folderId}`, { method: "PATCH", body: { name } });
}

/**
 * Deletes a folder; its images and subfolders move up to the parent.
 */
export function deleteImageFolder(folderId: string): Promise<ControllerResult<unknown>> {
  return apiRequest(`/images/folders/${folderId}`, { method: "DELETE" });
}
