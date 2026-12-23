import type { ISheetResource } from "@magista/shared";
import { beforeEach, describe, expect, it } from "vitest";

import { getDatabase } from "@/core/services/database";
import { createTestCharacter, createTestScene, resetDatabase } from "@/tests/database";

import { arenaResourceModels } from "./arenaResource";

const damage = (amount: number) => (resource: ISheetResource) =>
  resource.current === null ? null : { ...resource, current: resource.current - amount };

const npc = async (sceneId: string, current: number | null) =>
  getDatabase().arenaToken.create({
    data: { sceneId, name: "NPC", healthCurrent: current, healthMax: 20 },
  });

describe("dano e cura no Postgres", () => {
  beforeEach(resetDatabase);

  it("changes NPCs and sheets together and moves the sheet version", async () => {
    const scene = await createTestScene("Cena");
    const token = await npc(scene.id, 12);
    const untouched = await npc(scene.id, null);
    const character = await createTestCharacter("Zarkov", { health: [30, 40] });
    const result = await arenaResourceModels.change(
      { npcIds: [token.id, untouched.id], characterIds: [character.id] },
      "health",
      damage(5),
    );
    expect(result.npcIds).toEqual([token.id]);
    const [sheet] = result.sheets;
    expect(sheet?.character.sheet.resources.health).toEqual({ current: 25, max: 40 });
    expect(sheet?.previousUpdatedAt).toBe(character.updatedAt.toISOString());
    expect(sheet?.character.updatedAt).not.toBe(sheet?.previousUpdatedAt);
    const stored = await getDatabase().arenaToken.findUniqueOrThrow({ where: { id: token.id } });
    expect(stored).toMatchObject({ healthCurrent: 7, healthMax: 20 });
  });

  it("changes nothing at all when one target fails", async () => {
    const scene = await createTestScene("Cena");
    const token = await npc(scene.id, 12);
    const character = await createTestCharacter("Zarkov", { health: [30, 40] });
    await expect(
      arenaResourceModels.change(
        { npcIds: [token.id], characterIds: [character.id] },
        "health",
        (resource) => {
          if (resource.max === 40) throw new Error("falhou");
          return damage(5)(resource);
        },
      ),
    ).rejects.toThrow("falhou");
    const stored = await getDatabase().arenaToken.findUniqueOrThrow({ where: { id: token.id } });
    expect(stored.healthCurrent).toBe(12);
  });

  it("adds up hits that arrive at once", async () => {
    const character = await createTestCharacter("Zarkov", { health: [30, 40] });
    const targets = { npcIds: [], characterIds: [character.id] };
    await Promise.all(
      [1, 2, 3].map((hit) => arenaResourceModels.change(targets, "health", damage(hit))),
    );
    const last = await arenaResourceModels.change(targets, "health", damage(0));
    expect(last.sheets[0]?.character.sheet.resources.health.current).toBe(24);
  });
});
