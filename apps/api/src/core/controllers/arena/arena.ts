import { arenaResourceModels } from "@/core/models/arenaResource";
import { arenaSceneModels } from "@/core/models/arenaScene";
import { arenaSceneFolderModels } from "@/core/models/arenaSceneFolder";
import { arenaTokenModels } from "@/core/models/arenaToken";
import { arenaTurnModels } from "@/core/models/arenaTurn";
import { arenaWorldModels } from "@/core/models/arenaWorld";
import { characterModels } from "@/core/models/character";
import { accountModels } from "@/core/models/account";
import { imageAssets } from "@/core/controllers/mediaAsset";
import { arenaImages } from "@/core/services/media";

import type { IArenaController, IArenaControllerDeps } from "./arena.types";
import {
  createArenaContext,
  createArenaViewActions,
  createArenaSceneActions,
  createArenaTokenActions,
  createArenaTokenImageActions,
  createArenaStatusActions,
} from "./parts";

/**
 * Builds the Arena controller: scenes (maps), the live scene, tokens and their movement.
 * The GM manages everything; a player sees the live scene without hidden tokens and moves only the tokens of
 * characters granted to their account. Access is read again on every move, so a revoked grant stops at once.
 */
export function createArenaController(deps: IArenaControllerDeps): IArenaController {
  const context = createArenaContext(deps);
  return {
    ...createArenaViewActions(context),
    ...createArenaSceneActions(context),
    ...createArenaTokenActions(context),
    ...createArenaTokenImageActions(context),
    ...createArenaStatusActions(context),
  };
}

export const arenaController = createArenaController({
  scenes: arenaSceneModels,
  folders: arenaSceneFolderModels,
  tokens: arenaTokenModels,
  turns: arenaTurnModels,
  resources: arenaResourceModels,
  characters: characterModels,
  accounts: accountModels,
  images: arenaImages,
  assets: imageAssets,
  worlds: arenaWorldModels,
});
