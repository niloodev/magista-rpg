import { matchesSearch, type IFolder, type ILibraryImage } from "@magista/shared";

import { toMediaUrl } from "@/core/services/http";

import { IMAGE_PICKER_FOLDER_KEY, IMAGE_TEXTS, IMAGE_VIEW_MAX_SIDE } from "./images.constants";
import type { IImageCrumb, ImageFilter } from "./images.types";

const byPosition = <T extends { position: number; name: string }>(a: T, b: T) =>
  a.position - b.position || a.name.localeCompare(b.name, "pt-BR");

/**
 * Subfolders of a folder (null is the root) in manual order.
 */
export function childFolders(folders: IFolder[], parentId: string | null): IFolder[] {
  return folders.filter((folder) => folder.parentId === parentId).sort(byPosition);
}

/**
 * Images to show: with a query, every match in any folder; without, the images of the folder. Then the
 * use filter, keeping the manual order.
 */
export function visibleImages(
  images: ILibraryImage[],
  { folderId, query, filter }: { folderId: string | null; query: string; filter: ImageFilter },
): ILibraryImage[] {
  const searching = query.trim().length > 0;
  return images
    .filter((image) => (searching ? matchesSearch(image.name, query) : image.folderId === folderId))
    .filter((image) =>
      filter === "all" ? true : filter === "used" ? image.usageCount > 0 : image.usageCount === 0,
    )
    .sort((a, b) =>
      searching
        ? b.createdAt.localeCompare(a.createdAt)
        : a.position - b.position || b.createdAt.localeCompare(a.createdAt),
    );
}

/**
 * The first `limit` images of each folder in manual order (the tree draws folders in batches), and whether any
 * folder has more.
 */
export function firstOfEachFolder(
  images: ILibraryImage[],
  limit: number,
): { images: ILibraryImage[]; more: boolean } {
  const byFolder = new Map<string | null, ILibraryImage[]>();
  for (const image of images) {
    const list = byFolder.get(image.folderId);
    if (list) list.push(image);
    else byFolder.set(image.folderId, [image]);
  }
  let more = false;
  const kept: ILibraryImage[] = [];
  for (const list of byFolder.values()) {
    const sorted = [...list].sort(
      (a, b) => a.position - b.position || b.createdAt.localeCompare(a.createdAt),
    );
    if (sorted.length > limit) more = true;
    kept.push(...sorted.slice(0, limit));
  }
  return { images: kept, more };
}

/**
 * Path from the root to a folder, for the breadcrumb (a missing folder falls back to the root).
 */
export function folderCrumbs(folders: IFolder[], folderId: string | null): IImageCrumb[] {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const path: IImageCrumb[] = [];
  const seen = new Set<string>();
  let current = folderId ? byId.get(folderId) : undefined;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.unshift({ id: current.id, name: current.name, current: false });
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  const crumbs = [{ id: null, name: IMAGE_TEXTS.root, current: false }, ...path];
  return crumbs.map((crumb, index) => ({ ...crumb, current: index === crumbs.length - 1 }));
}

/**
 * Every folder as an option of a select, indented by depth, after the root.
 */
export function folderOptions(folders: IFolder[]): { id: string | null; label: string }[] {
  const options: { id: string | null; label: string }[] = [{ id: null, label: IMAGE_TEXTS.root }];
  const walk = (parentId: string | null, depth: number) => {
    for (const folder of childFolders(folders, parentId)) {
      options.push({ id: folder.id, label: `${"\u00a0\u00a0".repeat(depth)}${folder.name}` });
      walk(folder.id, depth + 1);
    }
  };
  walk(null, 1);
  return options;
}

/**
 * How many images each folder holds counting its subfolders, and how many direct subfolders it has.
 */
export function folderCounts(
  folders: IFolder[],
  images: ILibraryImage[],
): Map<string, { images: number; folders: number }> {
  const parents = new Map(folders.map((folder) => [folder.id, folder.parentId]));
  const counts = new Map(folders.map((folder) => [folder.id, { images: 0, folders: 0 }]));
  for (const folder of folders) {
    const parent = folder.parentId ? counts.get(folder.parentId) : undefined;
    if (parent) parent.folders += 1;
  }
  for (const image of images) {
    const seen = new Set<string>();
    let folderId = image.folderId;
    while (folderId && !seen.has(folderId)) {
      seen.add(folderId);
      const count = counts.get(folderId);
      if (count) count.images += 1;
      folderId = parents.get(folderId) ?? null;
    }
  }
  return counts;
}

/**
 * File size in KB or MB with a Portuguese decimal comma.
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024)
    return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("pt-BR")} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}

/**
 * Pixel size as "1.920 × 1.080 px".
 */
export function formatDimensions(width: number, height: number): string {
  return `${width.toLocaleString("pt-BR")} × ${height.toLocaleString("pt-BR")} px`;
}

/**
 * Short format name of a content type ("image/webp" is "WEBP").
 */
export function formatType(contentType: string): string {
  return (contentType.split("/")[1] ?? contentType).replace("jpeg", "jpg").toUpperCase();
}

/**
 * Upload date as "1 de dezembro de 2026".
 */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * Reads the expanded folders saved on this device, ignoring anything malformed.
 */
export function parseFolderIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Path of the version of an image to look at in a panel or a viewer: the display version of a big image, the
 * full image when it is small enough, else the thumbnail (big images stored before display versions existed).
 */
export function viewUrlOf(image: ILibraryImage): string {
  if (image.displayUrl) return image.displayUrl;
  if (Math.max(image.width, image.height) <= IMAGE_VIEW_MAX_SIDE) return image.url;
  return image.thumbUrl ?? image.url;
}

/**
 * Thumbnail path of a stored image path ("/media/media/<id>/full.webp" gives ".../thumb.webp"), or the path itself
 * for images stored before thumbnails existed.
 */
export function thumbPathOf(path: string): string {
  return path.replace(/(\/media\/media\/[0-9a-f-]{36}\/)full\.[a-z]+$/, "$1thumb.webp");
}

/**
 * What an image field shows for an image picked in the library (its name and thumbnail URL).
 */
export function pickedPreview(
  image: ILibraryImage | null,
): { name: string; url: string | null } | null {
  return image ? { name: image.name, url: toMediaUrl(image.thumbUrl ?? image.url) } : null;
}

/**
 * Folder a file dropped on an image field goes to: the one the picker used last, when it still exists.
 */
export function uploadFolderOf(remembered: string | null, folders: IFolder[]): string | null {
  return remembered && folders.some((folder) => folder.id === remembered) ? remembered : null;
}

/**
 * Folder the picker opened last on this device (uploads made from an image field land there too).
 */
export function readPickerFolder(): string | null {
  try {
    return window.localStorage.getItem(IMAGE_PICKER_FOLDER_KEY);
  } catch {
    return null;
  }
}

/**
 * Remembers the folder the picker is showing.
 */
export function savePickerFolder(folderId: string | null): void {
  try {
    if (folderId) window.localStorage.setItem(IMAGE_PICKER_FOLDER_KEY, folderId);
    else window.localStorage.removeItem(IMAGE_PICKER_FOLDER_KEY);
  } catch {
    return;
  }
}
