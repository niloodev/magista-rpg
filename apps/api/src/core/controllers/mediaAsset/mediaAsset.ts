import { randomUUID } from "node:crypto";

import { mediaAssetModels } from "@/core/models/mediaAsset";
import {
  assetFiles,
  assetIdOf,
  DISPLAY_MAX_SIDE,
  hashImage,
  readImageSize,
} from "@/core/services/media";

import { LEGACY_IMAGE_NAME } from "./mediaAsset.constants";
import type { IImageAssets, IImageAssetsDeps } from "./mediaAsset.types";
import { toIngested } from "./mediaAsset.utils";

/**
 * Shared image assets: one stored copy per distinct image (by content hash), with an optimized version and a
 * thumbnail, linked by key from scenes, sheets and tokens. Every asset lives in the image library until the GM
 * deletes it there.
 */
export function createImageAssets({
  assets,
  files,
  readSize,
  hash,
  newId,
}: IImageAssetsDeps): IImageAssets {
  const ingest: IImageAssets["ingest"] = async (body, placement) => {
    const size = readSize(body);
    if (!size) return null;
    const contentHash = hash(body);
    const existing = await assets.linkByHash(contentHash);
    if (existing) return toIngested(existing, true);
    const id = newId();
    const stored = await files.put(id, body);
    if (!stored) return null;
    const created = await assets
      .create({ id, hash: contentHash, ...stored, ...size }, placement)
      .catch(async (error: unknown) => {
        await files.remove(id);
        throw error;
      });
    if (created) return toIngested(created, false);
    await files.remove(id);
    const winner = await assets.linkByHash(contentHash);
    return winner ? toIngested(winner, true) : null;
  };

  const release: IImageAssets["release"] = async (key) => {
    if (!key || assetIdOf(key)) return;
    if ((await assets.countReferences(key)) === 0) await files.removeKey(key);
  };

  const discard: IImageAssets["discard"] = async (id, key) => {
    if (!(await assets.removeUnused(id, key))) return false;
    await files.remove(id);
    return true;
  };

  const adoptLegacy: IImageAssets["adoptLegacy"] = async (report) => {
    let moved = 0;
    let failed = 0;
    for (const legacyKey of await assets.listLegacyKeys()) {
      try {
        const body = await files.readOriginal(legacyKey);
        const [usage] = body ? await assets.listUsages(legacyKey) : [];
        const name = usage?.label ?? LEGACY_IMAGE_NAME;
        const stored = body ? await ingest(body, { name, folderId: null, linked: true }) : null;
        if (!stored) {
          failed += 1;
          report(`x ${legacyKey}: imagem não encontrada ou inválida`);
          continue;
        }
        await assets.replaceKey(legacyKey, stored.key);
        await files.removeKey(legacyKey);
        moved += 1;
        report(`+ ${legacyKey} -> ${stored.key}`);
      } catch (error) {
        failed += 1;
        report(`x ${legacyKey}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return { moved, failed };
  };

  const link: IImageAssets["link"] = (id) => assets.link(id);

  const backfillDisplays: IImageAssets["backfillDisplays"] = async (report) => {
    let made = 0;
    let failed = 0;
    for (const asset of await assets.listMissingDisplay(DISPLAY_MAX_SIDE)) {
      try {
        const body = await files.readOriginal(asset.key);
        const key = body ? await files.putDisplay(asset.id, body) : null;
        if (!key) {
          failed += 1;
          report(`x ${asset.key}: imagem não encontrada ou ilegível`);
          continue;
        }
        await assets.setDisplayKey(asset.id, key);
        made += 1;
        report(`+ ${key}`);
      } catch (error) {
        failed += 1;
        report(`x ${asset.key}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return { made, failed };
  };

  return { ingest, link, release, discard, adoptLegacy, backfillDisplays };
}

export const imageAssets = createImageAssets({
  assets: mediaAssetModels,
  files: assetFiles,
  readSize: readImageSize,
  hash: hashImage,
  newId: randomUUID,
});
