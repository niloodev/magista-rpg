import type { IArenaTurnOrder } from "@magista/shared";
import { beforeEach, describe, expect, it } from "vitest";

import { getDatabase } from "@/core/services/database";
import { createTestScene, resetDatabase } from "@/tests/database";

import { arenaTurnModels } from "./arenaTurn";

const createToken = (sceneId: string, name: string) =>
  getDatabase().arenaToken.create({ data: { sceneId, name } });

describe("ordem de turnos no Postgres", () => {
  beforeEach(resetDatabase);

  it("writes the order, the round and the current token, and reads them back", async () => {
    const scene = await createTestScene("Cena");
    const a = await createToken(scene.id, "A");
    const b = await createToken(scene.id, "B");
    const order: IArenaTurnOrder = {
      sceneId: scene.id,
      round: 3,
      currentTokenId: b.id,
      entries: [
        { tokenId: b.id, initiative: 18 },
        { tokenId: a.id, initiative: null },
      ],
    };
    expect(await arenaTurnModels.change(scene.id, () => order)).toEqual({ order, changed: true });
    expect(await arenaTurnModels.findOrder(scene.id)).toEqual(order);
    const next = { ...order, currentTokenId: null, entries: [{ tokenId: a.id, initiative: 5 }] };
    expect(await arenaTurnModels.change(scene.id, () => next)).toEqual({
      order: next,
      changed: true,
    });
  });

  it("leaves the order alone when nothing changes and answers null without the scene", async () => {
    const scene = await createTestScene("Cena");
    const result = await arenaTurnModels.change(scene.id, () => null);
    expect(result).toMatchObject({ changed: false, order: { round: 1, entries: [] } });
    expect(await arenaTurnModels.change(crypto.randomUUID(), () => null)).toBeNull();
  });

  it("skips tokens that belong to another scene", async () => {
    const scene = await createTestScene("Cena");
    const other = await createTestScene("Outra");
    const foreign = await createToken(other.id, "Fora");
    const result = await arenaTurnModels.change(scene.id, (order) => ({
      ...order,
      entries: [{ tokenId: foreign.id, initiative: 10 }],
    }));
    expect(result?.order.entries).toEqual([]);
  });

  it("applies commands sent at once one after the other", async () => {
    const scene = await createTestScene("Cena");
    await Promise.all(
      Array.from({ length: 5 }, () =>
        arenaTurnModels.change(scene.id, (order) => ({ ...order, round: order.round + 1 })),
      ),
    );
    expect((await arenaTurnModels.findOrder(scene.id))?.round).toBe(6);
  });
});
