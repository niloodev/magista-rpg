import type { IImageUsage, ILibraryImage, ImageUsageKind } from "@magista/shared";

import { mediaUrlOf, thumbUrlOf } from "@/core/services/media";

import type { ImageUsageRow, LibraryImageRow } from "./mediaAsset.types";

/**
 * Maps a stored asset (with its use count) to the library DTO.
 */
export function toLibraryImage(row: LibraryImageRow): ILibraryImage {
  return {
    id: row.id,
    name: row.name,
    folderId: row.folderId,
    position: row.position,
    url: mediaUrlOf(row.key) ?? "",
    thumbUrl: thumbUrlOf(row.key),
    displayUrl: mediaUrlOf(row.displayKey),
    width: row.width,
    height: row.height,
    bytes: row.bytes,
    contentType: row.contentType,
    createdAt: row.createdAt.toISOString(),
    usageCount: Number(row.usageCount),
  };
}

const USAGE_LABELS: Record<ImageUsageKind, (owner: string, scene: string) => string> = {
  avatar: (owner) => `Avatar de ${owner}`,
  art: (owner) => `Arte de ${owner}`,
  figure: (owner) => `Token isométrico de ${owner}`,
  map: (owner) => `Mapa da cena ${owner}`,
  token: (owner, scene) => `Token ${owner} na cena ${scene}`,
  journal: (owner) => `Documento ${owner} do Jornal`,
};

/**
 * Readable place of one use of an image ("Avatar de Talis", "Token Goblin na cena Cripta").
 */
export function toImageUsage(row: ImageUsageRow): IImageUsage {
  return {
    kind: row.kind,
    label: USAGE_LABELS[row.kind](row.owner ?? "sem nome", row.scene ?? "sem nome"),
  };
}
