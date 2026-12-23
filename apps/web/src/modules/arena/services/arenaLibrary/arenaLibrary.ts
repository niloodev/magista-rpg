import {
  type ControllerResult,
  type IArenaBoardInput,
  type IArenaFolder,
  type IArenaLibrary,
  type IArenaScene,
  type IMoveArenaLibraryItemInput,
} from "@magista/shared";

import { apiRequest, toMediaUrl } from "@/core/services/http";

/**
 * Scenes and scene folders of the GM library.
 */
export function fetchArenaLibrary(): Promise<ControllerResult<IArenaLibrary>> {
  return apiRequest<IArenaLibrary>("/arena/library");
}

/**
 * The map URL of every scene (absolute), the most likely next ones first, for the loading screen to warm the browser cache.
 */
export async function fetchArenaMapUrls(): Promise<string[]> {
  const result = await apiRequest<string[]>("/arena/maps");
  if ("error" in result) return [];
  return result.payload.flatMap((path) => toMediaUrl(path) ?? []);
}

/**
 * Creates an empty scene (no map yet) at the end of a folder (null is the root).
 */
export function createArenaScene(
  name: string,
  folderId: string | null,
): Promise<ControllerResult<IArenaScene>> {
  return apiRequest<IArenaScene>("/arena/scenes", { method: "POST", body: { name, folderId } });
}

/**
 * Points a scene to a map of the image library (replaces the previous one; tokens follow like an upload).
 */
export function setArenaSceneMapFromAsset(
  sceneId: string,
  assetId: string,
): Promise<ControllerResult<unknown>> {
  return apiRequest(`/arena/scenes/${sceneId}/map/asset`, { method: "PUT", body: { assetId } });
}

export function setArenaSceneBoard(
  sceneId: string,
  board: IArenaBoardInput,
): Promise<ControllerResult<unknown>> {
  return apiRequest(`/arena/scenes/${sceneId}/board`, { method: "PUT", body: board });
}

export function renameArenaScene(
  sceneId: string,
  name: string,
): Promise<ControllerResult<unknown>> {
  return apiRequest(`/arena/scenes/${sceneId}`, { method: "PATCH", body: { name } });
}

export function deleteArenaScene(sceneId: string): Promise<ControllerResult<unknown>> {
  return apiRequest(`/arena/scenes/${sceneId}`, { method: "DELETE" });
}

/**
 * Puts a scene live for the whole table (null takes the Arena off the air).
 */
export function setArenaLiveScene(sceneId: string | null): Promise<ControllerResult<unknown>> {
  return apiRequest("/arena/active", { method: "PUT", body: { sceneId } });
}

export function createArenaFolder(
  name: string,
  parentId: string | null,
): Promise<ControllerResult<IArenaFolder>> {
  return apiRequest<IArenaFolder>("/arena/folders", { method: "POST", body: { name, parentId } });
}

export function renameArenaFolder(
  folderId: string,
  name: string,
): Promise<ControllerResult<unknown>> {
  return apiRequest(`/arena/folders/${folderId}`, { method: "PATCH", body: { name } });
}

/**
 * Deletes a folder; its scenes and subfolders move up to the parent.
 */
export function deleteArenaFolder(folderId: string): Promise<ControllerResult<unknown>> {
  return apiRequest(`/arena/folders/${folderId}`, { method: "DELETE" });
}

export function moveArenaLibraryItem(
  move: IMoveArenaLibraryItemInput,
): Promise<ControllerResult<unknown>> {
  return apiRequest("/arena/library/move", { method: "POST", body: move });
}
