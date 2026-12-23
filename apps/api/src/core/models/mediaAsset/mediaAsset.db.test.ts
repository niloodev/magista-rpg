import { beforeEach, describe, expect, it } from "vitest";

import { getDatabase } from "@/core/services/database";
import {
  createTestCharacter,
  createTestDocument,
  createTestImage,
  createTestScene,
  resetDatabase,
} from "@/tests/database";

import { mediaAssetModels } from "./mediaAsset";

const LONG_AGO = new Date("2026-01-01T00:00:00Z");

describe("imagens no Postgres", () => {
  beforeEach(resetDatabase);

  it("deletes only what nothing uses and nothing linked just now", async () => {
    const free = await createTestImage("livre", { linkedAt: LONG_AGO });
    const recent = await createTestImage("recente");
    expect(await mediaAssetModels.removeUnused(free.id, free.key)).toBe(true);
    expect(await mediaAssetModels.removeUnused(free.id, free.key)).toBe(false);
    expect(await mediaAssetModels.removeUnused(recent.id, recent.key)).toBe(false);
  });

  it.each(["avatarKey", "artKey", "figureKey", "mapKey", "tokenKey", "journalKey"])(
    "keeps an image in use (%s) and counts it",
    async (place) => {
      const image = await createTestImage("usada", { linkedAt: LONG_AGO });
      const scene = await createTestScene("Cena");
      const character = await createTestCharacter("Zarkov");
      const database = getDatabase();
      if (place === "mapKey")
        await database.arenaScene.update({ where: { id: scene.id }, data: { mapKey: image.key } });
      else if (place === "tokenKey")
        await database.arenaToken.create({ data: { sceneId: scene.id, imageKey: image.key } });
      else if (place === "journalKey") await createTestDocument("Carta", { imageKey: image.key });
      else
        await database.character.update({
          where: { id: character.id },
          data: { [place]: image.key },
        });
      expect(await mediaAssetModels.removeUnused(image.id, image.key)).toBe(false);
      expect(await mediaAssetModels.countReferences(image.key)).toBe(1);
      expect(await mediaAssetModels.listUsages(image.key)).toHaveLength(1);
      expect((await mediaAssetModels.findImage(image.id))?.usageCount).toBe(1);
      await mediaAssetModels.replaceKey(image.key, "assets/nova.webp");
      expect(await mediaAssetModels.countReferences(image.key)).toBe(0);
      expect(await mediaAssetModels.countReferences("assets/nova.webp")).toBe(1);
    },
  );

  it("puts a new image at the top and refuses the same bytes twice", async () => {
    await createTestImage("antiga", { position: 0 });
    const asset = {
      id: crypto.randomUUID(),
      hash: "h",
      key: "assets/h.webp",
      thumbKey: null,
      displayKey: null,
      width: 1,
      height: 1,
      bytes: 1,
      contentType: "image/webp",
    };
    const placement = { name: "nova", folderId: null, linked: false };
    expect(await mediaAssetModels.create(asset, placement)).toMatchObject({ id: asset.id });
    expect(
      await mediaAssetModels.create({ ...asset, id: crypto.randomUUID(), key: "outra" }, placement),
    ).toBeNull();
    expect((await mediaAssetModels.listLibrary()).map((image) => image.name)).toEqual([
      "nova",
      "antiga",
    ]);
  });
});
