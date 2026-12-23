import { createFolderTree } from "@/core/models/folderTree";
import { IMAGE_ORDER_LOCK } from "@/core/models/mediaAsset";

import type { IMediaFolderModels } from "./mediaFolder.types";

const { models, moveLeaf, moveLeaves } = createFolderTree({
  folderTable: "media_folders",
  leafTable: "media_assets",
  leafTieBreak: "newest",
  touchesLeaf: false,
  lockLeaves: (tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(${IMAGE_ORDER_LOCK})`,
});

export const mediaFolderModels: IMediaFolderModels = {
  ...models,
  moveImage: moveLeaf,
  moveImages: moveLeaves,
};
