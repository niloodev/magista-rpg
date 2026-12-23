import { expect, type APIRequestContext } from "@playwright/test";

import { apiAs, payloadOf, type CharacterSummary } from "../support/api";
import {
  controlConnection,
  RECONNECT_TEST_TIMEOUT_MS,
  RECONNECT_TIMEOUT_MS,
} from "../support/connection";
import { GM, PLAYER } from "../support/env";
import { e2eState } from "../support/fixtures";
import { dismissRoll, loginAs, openSheet } from "../support/session";
import { test } from "../support/test";

const NAME = `E2E Acesso ${Date.now().toString(36)}`;
const FORBIDDEN = "Você não tem acesso a esta ficha.";

test.describe("mesa ao vivo: acesso e reconexão", () => {
  let gm: APIRequestContext;
  let characterId = "";
  let playerId = "";

  const giveAccess = async (accountIds: string[]) => {
    await payloadOf(await gm.put(`/characters/${characterId}/access`, { data: { accountIds } }));
  };

  test.beforeAll(async () => {
    gm = await apiAs(GM);
    const created = await payloadOf<CharacterSummary>(
      await gm.post("/characters", { data: { name: NAME } }),
    );
    characterId = created.id;
    const accounts = await payloadOf<{ id: string; login: string }[]>(await gm.get("/accounts"));
    playerId = accounts.find((account) => account.login === PLAYER.login)?.id ?? "";
  });

  test.afterAll(async () => {
    await gm.delete(`/characters/${characterId}`);
    await gm.dispose();
  });

  test("o jogador conectado ganha e perde a ficha na hora, sem recarregar", async ({ page }) => {
    await loginAs(page, PLAYER);
    await expect(page.getByText("Conectado", { exact: true })).toBeVisible();
    const link = page.getByRole("link", { name: NAME, exact: true });
    await expect(link).toHaveCount(0);
    await giveAccess([playerId]);
    await expect(link).toBeVisible();
    await giveAccess([]);
    await expect(link).toHaveCount(0);
  });

  test("quem perde o acesso com a ficha aberta não salva nem recebe mais nada dela", async ({
    page,
  }) => {
    await giveAccess([playerId]);
    await loginAs(page, PLAYER);
    await openSheet(page, characterId);
    await giveAccess([]);
    const renamed = `${NAME} em segredo`;
    await payloadOf(await gm.patch(`/characters/${characterId}`, { data: { name: renamed } }));
    await page.getByRole("button", { name: "Aumentar Aberturas" }).first().click();
    await expect(page.getByText(FORBIDDEN)).toBeVisible();
    await expect(page.getByText(renamed)).toHaveCount(0);
    await page.reload();
    await expect(page.getByText(FORBIDDEN)).toBeVisible();
  });

  test("ao reconectar, o feed da mesa mostra a rolagem feita durante a queda", async ({
    browser,
  }) => {
    test.setTimeout(RECONNECT_TEST_TIMEOUT_MS);
    const table = await (await browser.newContext()).newPage();
    const connection = await controlConnection(table);
    await loginAs(table, PLAYER);
    await expect(table.getByText("Conectado", { exact: true })).toBeVisible();
    const gmPage = await (await browser.newContext()).newPage();
    await loginAs(gmPage, GM);
    await openSheet(gmPage, e2eState().playerCharacterId);
    const last = table.locator("ol > li").first();

    for (const skill of ["Força", "Destreza"]) {
      if (skill === "Destreza") {
        await connection.drop();
        await expect(table.getByText("Conectado", { exact: true })).toHaveCount(0);
      }
      await gmPage.getByRole("button", { name: `Rolar teste de ${skill}` }).click();
      await expect(gmPage.getByText(/^(Rolagem final|Crítico!)$/)).toBeVisible({ timeout: 8000 });
      await dismissRoll(gmPage);
      if (skill === "Força") await expect(last).toContainText("Teste de Força");
    }
    await expect(last).toContainText("Teste de Força");
    await connection.restore();
    await expect(last).toContainText("Teste de Destreza", { timeout: RECONNECT_TIMEOUT_MS });
  });
});
