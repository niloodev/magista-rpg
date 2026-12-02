import type { IMediaAsset } from "@/core/models/mediaAsset";

import type { IIngestedImage } from "./mediaAsset.types";

/**
 * What an upload gets back from a stored asset.
 */
export function toIngested(asset: IMediaAsset, existing: boolean): IIngestedImage {
  return { id: asset.id, key: asset.key, width: asset.width, height: asset.height, existing };
}
