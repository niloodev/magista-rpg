import { createEmptySheet } from "@magista/shared";
import { beforeEach, describe, expect, it } from "vitest";

import { getDatabase } from "@/core/services/database";
import { createTestCharacter, createTestScene, resetDatabase } from "@/tests/database";

import { characterModels } from "./character";

describe("fichas no Postgres", () => {
  beforeEach(resetDatabase);

  it("saves only over the version it was read from", async () => {
    const row = await createTestCharacter("Zarkov");
    const version = row.updatedAt.toISOString();
    const saved = await characterModels.updateSheet(row.id, createEmptySheet(), version);
    expect(saved?.updatedAt).not.toBe(version);
    expect(await characterModels.updateSheet(row.id, createEmptySheet(), version)).toBeNull();
    expect(await characterModels.updateSheet(row.id, createEmptySheet(), "ontem")).toBeNull();
  });

  it("changes outside the sheet keep its version", async () => {
    const row = await createTestCharacter("Zarkov");
    const scene = await createTestScene("Cena");
    const token = await getDatabase().arenaToken.create({
      data: { sceneId: scene.id, characterId: row.id, showName: false },
    });
    await characterModels.rename(row.id, "Zarkov II");
    await characterModels.setImageKey(row.id, "avatar", "assets/a.webp");
    const swapped = await characterModels.setImageKey(row.id, "avatar", "assets/b.webp");
    expect(swapped.previousKey).toBe("assets/a.webp");
    await characterModels.setTokenSettings(row.id, { style: "figure", showName: true });
    await characterModels.setFeatures(row.id, ["marked"]);
    const stored = await getDatabase().character.findUniqueOrThrow({ where: { id: row.id } });
    expect(stored).toMatchObject({
      name: "Zarkov II",
      avatarKey: "assets/b.webp",
      tokenStyle: "figure",
      showTokenName: true,
      features: ["marked"],
      updatedAt: row.updatedAt,
    });
    const shown = await getDatabase().arenaToken.findUniqueOrThrow({ where: { id: token.id } });
    expect(shown.showName).toBe(true);
    expect(await characterModels.findSheetEffects(row.id)).not.toBeNull();
    expect(await characterModels.findSheetEffects(crypto.randomUUID())).toBeNull();
  });
});
