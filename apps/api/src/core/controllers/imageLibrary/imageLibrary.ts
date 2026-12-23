import {
  IMAGE_LIBRARY_MAX_BYTES,
  imageFitsUse,
  imageIdSchema,
  imageNameFromFile,
  moveImageLibraryItemInputSchema,
  moveImagesInputSchema,
  renameImageInputSchema,
  uploadImageQuerySchema,
} from "@magista/shared";

import { imageAssets } from "@/core/controllers/mediaAsset";
import { showcaseController } from "@/core/controllers/showcase";
import { mediaAssetModels } from "@/core/models/mediaAsset";
import { mediaFolderModels } from "@/core/models/mediaFolder";
import { readImageSize } from "@/core/services/media";

import { createFolderActions } from "../folderActions";
import { imageLibraryErrors } from "./imageLibrary.errors";
import type { IImageLibraryController, IImageLibraryControllerDeps } from "./imageLibrary.types";

const isId = (id: string) => imageIdSchema.safeParse(id).success;

/**
 * Builds the image library controller (GM only): every stored image with its folders, uploads straight to a
 * folder, renaming, moving, the places that use an image and deleting the ones nothing uses.
 */
export function createImageLibraryController({
  images,
  folders,
  assets,
  readSize,
  isShowcased,
}: IImageLibraryControllerDeps): IImageLibraryController {
  const failed = (action: string, error: unknown) => {
    console.error(`${action} failed:`, error);
    return { error: imageLibraryErrors.unexpected };
  };

  const list: IImageLibraryController["list"] = async (viewer) => {
    if (viewer.role !== "GM") return { error: imageLibraryErrors.gmOnly };
    try {
      const [imageList, folderList] = await Promise.all([images.listLibrary(), folders.list()]);
      return { message: "Imagens carregadas", payload: { images: imageList, folders: folderList } };
    } catch (error) {
      return failed("listImages", error);
    }
  };

  const upload: IImageLibraryController["upload"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: imageLibraryErrors.gmOnly };
    const query = uploadImageQuerySchema.safeParse({ folderId: input.folderId || null });
    if (!query.success) return { error: imageLibraryErrors.folderNotFound };
    if (!input.file || input.file.length === 0) return { error: imageLibraryErrors.imageMissing };
    if (input.file.length > IMAGE_LIBRARY_MAX_BYTES)
      return { error: imageLibraryErrors.imageTooLarge };
    const size = readSize(input.file);
    if (!size) return { error: imageLibraryErrors.imageInvalid };
    if (!imageFitsUse(size, "map")) return { error: imageLibraryErrors.imageTooBig };
    const { folderId } = query.data;
    try {
      if (folderId && !(await folders.findById(folderId)))
        return { error: imageLibraryErrors.folderNotFound };
      const stored = await assets.ingest(input.file, {
        name: imageNameFromFile(input.fileName),
        folderId,
        linked: false,
      });
      if (!stored) return { error: imageLibraryErrors.imageInvalid };
      const image = await images.findImage(stored.id);
      if (!image) return { error: imageLibraryErrors.imageNotFound };
      return {
        message: stored.existing ? "Essa imagem já estava na biblioteca." : "Imagem enviada",
        payload: { image, existing: stored.existing },
      };
    } catch (error) {
      return failed("uploadImage", error);
    }
  };

  const rename: IImageLibraryController["rename"] = async (viewer, id, input) => {
    if (viewer.role !== "GM") return { error: imageLibraryErrors.gmOnly };
    if (!isId(id)) return { error: imageLibraryErrors.imageNotFound };
    const parsed = renameImageInputSchema.safeParse(input);
    if (!parsed.success) return { error: imageLibraryErrors.invalidName };
    try {
      if (!(await images.rename(id, parsed.data.name)))
        return { error: imageLibraryErrors.imageNotFound };
      const image = await images.findImage(id);
      return image
        ? { message: "Imagem renomeada", payload: image }
        : { error: imageLibraryErrors.imageNotFound };
    } catch (error) {
      return failed("renameImage", error);
    }
  };

  const usages: IImageLibraryController["usages"] = async (viewer, id) => {
    if (viewer.role !== "GM") return { error: imageLibraryErrors.gmOnly };
    if (!isId(id)) return { error: imageLibraryErrors.imageNotFound };
    try {
      const asset = await images.findById(id);
      if (!asset) return { error: imageLibraryErrors.imageNotFound };
      return { message: "Usos carregados", payload: await images.listUsages(asset.key) };
    } catch (error) {
      return failed("imageUsages", error);
    }
  };

  const remove: IImageLibraryController["remove"] = async (viewer, id) => {
    if (viewer.role !== "GM") return { error: imageLibraryErrors.gmOnly };
    if (!isId(id)) return { error: imageLibraryErrors.imageNotFound };
    try {
      const asset = await images.findById(id);
      if (!asset) return { error: imageLibraryErrors.imageNotFound };
      if (isShowcased(asset.id)) return { error: imageLibraryErrors.showcasing };
      if ((await images.listUsages(asset.key)).length > 0)
        return { error: imageLibraryErrors.inUse };
      if (!(await assets.discard(asset.id, asset.key)))
        return {
          error:
            (await images.listUsages(asset.key)).length > 0
              ? imageLibraryErrors.inUse
              : imageLibraryErrors.recentlyLinked,
        };
      return { message: "Imagem excluída", payload: { id } };
    } catch (error) {
      return failed("deleteImage", error);
    }
  };

  const moveMany: IImageLibraryController["moveMany"] = async (viewer, input) => {
    if (viewer.role !== "GM") return { error: imageLibraryErrors.gmOnly };
    const parsed = moveImagesInputSchema.safeParse(input);
    if (!parsed.success) return { error: imageLibraryErrors.invalidMove };
    const { ids, folderId } = parsed.data;
    try {
      if (folderId && !(await folders.findById(folderId)))
        return { error: imageLibraryErrors.folderNotFound };
      const moved = await folders.moveImages([...new Set(ids)], folderId);
      return moved > 0
        ? { message: "Imagens movidas", payload: { moved } }
        : { error: imageLibraryErrors.imageNotFound };
    } catch (error) {
      return failed("moveImages", error);
    }
  };

  const { moveItem, ...folderActions } = createFolderActions({
    folders,
    errors: { ...imageLibraryErrors, invalidName: imageLibraryErrors.invalidFolderName },
    moveSchema: moveImageLibraryItemInputSchema,
    moveLeaf: async (id, parentId, index) =>
      (await folders.moveImage(id, parentId, index)) ? null : imageLibraryErrors.imageNotFound,
    failed,
  });

  return {
    list,
    upload,
    rename,
    usages,
    remove,
    move: moveItem,
    moveMany,
    ...folderActions,
  };
}

export const imageLibraryController = createImageLibraryController({
  images: mediaAssetModels,
  folders: mediaFolderModels,
  assets: imageAssets,
  readSize: readImageSize,
  isShowcased: (assetId) => showcaseController.isShowing(assetId),
});
