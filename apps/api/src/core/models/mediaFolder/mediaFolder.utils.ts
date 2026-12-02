import type { IFolder } from "@magista/shared";

interface MediaFolderRow {
  id: string;
  name: string;
  parentId: string | null;
  position: number;
}

/**
 * Maps a stored image folder to the DTO.
 */
export function toMediaFolder(row: MediaFolderRow): IFolder {
  return { id: row.id, name: row.name, parentId: row.parentId, position: row.position };
}

/**
 * Minimal folder shape for the cycle check (only the tree links matter).
 */
export function toMediaFolderLink(row: { id: string; parentId: string | null }): IFolder {
  return { id: row.id, parentId: row.parentId, name: "", position: 0 };
}
