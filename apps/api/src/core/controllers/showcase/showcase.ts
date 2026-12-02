import { randomUUID } from "node:crypto";

import { showcaseRequestSchema, showcaseStopSchema } from "@magista/shared";

import { accountModels } from "@/core/models/account";
import { mediaAssetModels } from "@/core/models/mediaAsset";

import { showcaseErrors } from "./showcase.errors";
import type {
  IShowcaseController,
  IShowcaseControllerDeps,
  IShowcaseDelivery,
} from "./showcase.types";
import { showcaseCard } from "./showcase.utils";

/**
 * Builds the showcase controller: the GM shows a library image to the table or to chosen players. Only one is
 * shown at a time (in memory); showing another replaces it, and stopping closes it for everyone who saw it.
 */
export function createShowcaseController({
  images,
  accounts,
  createId,
  now,
}: IShowcaseControllerDeps): IShowcaseController {
  let active: IShowcaseDelivery | null = null;

  const show: IShowcaseController["show"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: showcaseErrors.gmOnly };
    const parsed = showcaseRequestSchema.safeParse(input);
    if (!parsed.success) return { error: showcaseErrors.invalidRequest };
    const { assetId, title } = parsed.data;
    const accountIds = parsed.data.accountIds ? [...new Set(parsed.data.accountIds)] : null;
    try {
      const image = await images.findImage(assetId);
      if (!image) return { error: showcaseErrors.imageNotFound };
      if (accountIds && (await accounts.countPlayersByIds(accountIds)) !== accountIds.length)
        return { error: showcaseErrors.accountNotFound };
      const showcase = {
        id: createId(),
        assetId,
        title,
        imageUrl: image.displayUrl ?? image.url,
        thumbUrl: image.thumbUrl,
        width: image.width,
        height: image.height,
        audience: accountIds ? ("some" as const) : ("table" as const),
        shownAt: now().toISOString(),
      };
      const replaced = active;
      active = { showcase, accountIds };
      return {
        message: "Imagem mostrada",
        payload: { showcase, accountIds, card: showcaseCard(showcase), replaced },
      };
    } catch (error) {
      console.error("showcase failed:", error);
      return { error: showcaseErrors.unexpected };
    }
  };

  const stop: IShowcaseController["stop"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: showcaseErrors.gmOnly };
    const parsed = showcaseStopSchema.safeParse(input);
    if (!parsed.success) return { error: showcaseErrors.invalidRequest };
    if (!active || active.showcase.id !== parsed.data.id)
      return { error: showcaseErrors.notActive };
    const stopped = active;
    active = null;
    return { message: "Imagem fechada para todos", payload: stopped };
  };

  const current: IShowcaseController["current"] = (viewer) =>
    viewer.role === "GM" ? (active?.showcase ?? null) : null;

  const isShowing: IShowcaseController["isShowing"] = (assetId) =>
    active?.showcase.assetId === assetId;

  return { show, stop, current, isShowing };
}

export const showcaseController = createShowcaseController({
  images: mediaAssetModels,
  accounts: accountModels,
  createId: randomUUID,
  now: () => new Date(),
});
