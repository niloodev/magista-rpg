import type { ControllerResult, IRollResult, IShowcase } from "@magista/shared";

import type { IAccountModels } from "@/core/models/account";
import type { IMediaAssetModels } from "@/core/models/mediaAsset";

import type { IViewer } from "../controllers.types";
import type { ShowcaseError } from "./showcase.errors";

export interface IShowcaseControllerDeps {
  images: Pick<IMediaAssetModels, "findImage">;
  accounts: Pick<IAccountModels, "countPlayersByIds">;
  createId: () => string;
  now: () => Date;
}

/** Who sees a showcase: the player accounts, or null for the whole table (the GM always sees it). */
export interface IShowcaseAudience {
  accountIds: string[] | null;
}

export interface IShowcaseDelivery extends IShowcaseAudience {
  showcase: IShowcase;
}

export interface IShowcaseShown extends IShowcaseDelivery {
  /** Card for the feed of the same audience (opens the viewer again). */
  card: IRollResult;
  /** Showcase this one replaced (closed for its own audience). */
  replaced: IShowcaseDelivery | null;
}

type Result<T> = Promise<ControllerResult<T, ShowcaseError>>;

export interface IShowcaseController {
  /** Shows a library image to the table or to some players, replacing the one being shown. */
  show: (viewer: IViewer, input: unknown) => Result<IShowcaseShown>;
  /** Stops showing it (every viewer closes). */
  stop: (viewer: IViewer, input: unknown) => Result<IShowcaseDelivery>;
  /** The showcase being shown, for the GM (null for players or when none). */
  current: (viewer: IViewer) => IShowcase | null;
  /** Whether this image is being shown right now. */
  isShowing: (assetId: string) => boolean;
}
