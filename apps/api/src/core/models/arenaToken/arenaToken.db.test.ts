import { beforeEach, describe, expect, it } from "vitest";

import { getDatabase } from "@/core/services/database";
import { createTestCharacter, createTestScene, resetDatabase } from "@/tests/database";

import { arenaTokenModels } from "./arenaToken";

const input = {
  characterId: null,
  name: "NPC",
  x: 0,
  y: 0,
  size: 140,
  hidden: false,
  tokenStyle: "portrait" as const,
};

describe("tokens no Postgres", () => {
  beforeEach(resetDatabase);

  it("moves several tokens and, with a guard, only the visible ones of that scene", async () => {
    const scene = await createTestScene("Cena");
    const other = await createTestScene("Outra");
    const visible = await arenaTokenModels.create(scene.id, input);
    const hidden = await arenaTokenModels.create(scene.id, { ...input, hidden: true });
    const foreign = await arenaTokenModels.create(other.id, input);
    const moves = [visible, hidden, foreign].map((token) => ({
      tokenId: token?.id ?? "",
      x: 50.5,
      y: 60,
    }));
    const guarded = await arenaTokenModels.moveMany(moves, { sceneId: scene.id });
    expect(guarded.map(({ id, x, y }) => ({ id, x, y }))).toEqual([
      { id: visible?.id, x: 50.5, y: 60 },
    ]);
    expect(await arenaTokenModels.moveMany(moves)).toHaveLength(3);
  });

  it("holds the limit of visible tokens per sheet even when created at once", async () => {
    const scene = await createTestScene("Cena");
    const character = await createTestCharacter("Zarkov");
    const created = await Promise.all(
      Array.from({ length: 4 }, () =>
        arenaTokenModels.create(scene.id, { ...input, characterId: character.id }, 2),
      ),
    );
    expect(created.filter(Boolean)).toHaveLength(2);
  });

  it("reads the status from the sheet or from the token, with who may see it", async () => {
    const scene = await createTestScene("Cena");
    const character = await createTestCharacter("Zarkov", { health: [30, 40] });
    const account = await getDatabase().account.create({
      data: { login: "Ana", loginKey: "ana", passwordHash: "x" },
    });
    const npc = await arenaTokenModels.create(scene.id, input);
    const sheet = await arenaTokenModels.create(scene.id, {
      ...input,
      characterId: character.id,
      hidden: true,
    });
    await arenaTokenModels.updateMany([
      {
        id: npc?.id ?? "",
        patch: { healthCurrent: 7, healthMax: 9, statusViewerIds: [account.id] },
      },
    ]);
    const all = await arenaTokenModels.listStatuses({ sceneId: scene.id, includeHidden: true });
    expect(all.find((row) => row.id === npc?.id)).toMatchObject({
      status: { health: { current: 7, max: 9 } },
      access: { public: false, accountIds: [account.id] },
    });
    expect(all.find((row) => row.id === sheet?.id)).toMatchObject({
      characterId: character.id,
      status: { health: { current: 30, max: 40 } },
    });
    const seen = await arenaTokenModels.listStatuses({ sceneId: scene.id, includeHidden: false });
    expect(seen.map((row) => row.id)).toEqual([npc?.id]);
    expect(await arenaTokenModels.listStatuses({ ids: [] })).toEqual([]);
  });

  it("swaps the image and tells the one it replaced", async () => {
    const scene = await createTestScene("Cena");
    const token = await arenaTokenModels.create(scene.id, input);
    await arenaTokenModels.setImageKey(token?.id ?? "", "assets/a.webp");
    const swapped = await arenaTokenModels.setImageKey(token?.id ?? "", "assets/b.webp");
    expect(swapped?.previousKey).toBe("assets/a.webp");
    expect(await arenaTokenModels.setImageKey(crypto.randomUUID(), null)).toBeNull();
  });
});
