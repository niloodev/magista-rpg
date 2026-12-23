import {
  ARENA_TOKEN_IMAGE_MAX_BYTES,
  ARENA_TOKEN_IMAGE_MAX_SIDE,
  contextImageName,
  imageFitsUse,
  useImageInputSchema,
} from "@magista/shared";

import { arenaErrors } from "../../arena.errors";
import type { IArenaController } from "../../arena.types";
import { tokenAudience } from "../../arena.utils";
import type { IArenaContext } from "../arenaContext";

/**
 * The own image of an NPC token: uploaded, picked in the image library or taken off.
 */
export function createArenaTokenImageActions({
  scenes,
  tokens,
  images,
  assets,
  failed,
  isId,
  cleanup,
}: IArenaContext): Pick<
  IArenaController,
  "setTokenImage" | "setTokenImageFromAsset" | "removeTokenImage"
> {
  const setTokenImage: IArenaController["setTokenImage"] = async (viewer, id, upload) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.tokenNotFound };
    if (!upload.file || upload.file.length === 0) return { error: arenaErrors.imageMissing };
    if (upload.file.length > ARENA_TOKEN_IMAGE_MAX_BYTES)
      return { error: arenaErrors.imageTooLarge };
    const size = images.sizeOf(upload.file);
    if (!size) return { error: arenaErrors.imageInvalid };
    if (size.width > ARENA_TOKEN_IMAGE_MAX_SIDE || size.height > ARENA_TOKEN_IMAGE_MAX_SIDE)
      return { error: arenaErrors.tokenImageTooBig };
    try {
      const existing = await tokens.findById(id);
      if (!existing) return { error: arenaErrors.tokenNotFound };
      if (existing.characterId) return { error: arenaErrors.npcOnly };
      const stored = await assets.ingest(upload.file, {
        name: contextImageName(existing.name ?? "Token", "token"),
        folderId: null,
        linked: true,
      });
      if (!stored) return { error: arenaErrors.imageInvalid };
      return await linkTokenImage(id, stored.key);
    } catch (error) {
      return failed("setTokenImage", error);
    }
  };

  const linkTokenImage = async (
    id: string,
    key: string,
  ): Promise<Awaited<ReturnType<IArenaController["setTokenImage"]>>> => {
    const change = await tokens.setImageKey(id, key);
    if (!change) return { error: arenaErrors.tokenNotFound };
    if (change.previousKey && change.previousKey !== key)
      await cleanup(assets.release(change.previousKey));
    const audience = tokenAudience(change.token, await scenes.findActiveSceneId());
    return {
      message: "Imagem salva",
      payload: { token: change.token, audience, previousAudience: audience },
    };
  };

  const setTokenImageFromAsset: IArenaController["setTokenImageFromAsset"] = async (
    viewer,
    id,
    input,
  ) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.tokenNotFound };
    const parsed = useImageInputSchema.safeParse(input);
    if (!parsed.success) return { error: arenaErrors.imageNotFound };
    try {
      const existing = await tokens.findById(id);
      if (!existing) return { error: arenaErrors.tokenNotFound };
      if (existing.characterId) return { error: arenaErrors.npcOnly };
      const asset = await assets.link(parsed.data.assetId);
      if (!asset) return { error: arenaErrors.imageNotFound };
      if (!imageFitsUse(asset, "token")) return { error: arenaErrors.tokenImageTooBig };
      return await linkTokenImage(id, asset.key);
    } catch (error) {
      return failed("setTokenImageFromAsset", error);
    }
  };

  const removeTokenImage: IArenaController["removeTokenImage"] = async (viewer, id) => {
    if (viewer.role !== "GM") return { error: arenaErrors.gmOnly };
    if (!isId(id)) return { error: arenaErrors.tokenNotFound };
    try {
      const existing = await tokens.findById(id);
      if (!existing) return { error: arenaErrors.tokenNotFound };
      if (existing.characterId) return { error: arenaErrors.npcOnly };
      const change = await tokens.setImageKey(id, null);
      if (!change) return { error: arenaErrors.tokenNotFound };
      await cleanup(assets.release(change.previousKey));
      const audience = tokenAudience(change.token, await scenes.findActiveSceneId());
      return {
        message: "Imagem removida",
        payload: { token: change.token, audience, previousAudience: audience },
      };
    } catch (error) {
      return failed("removeTokenImage", error);
    }
  };

  return { setTokenImage, setTokenImageFromAsset, removeTokenImage };
}
