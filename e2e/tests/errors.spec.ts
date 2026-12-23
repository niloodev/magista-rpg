import { expect, test, type Page } from "@playwright/test";

import { openArena } from "../support/arena";
import { API_URL, PLAYER } from "../support/env";
import { e2eState } from "../support/fixtures";
import { loginAs } from "../support/session";

/** Answers the sheet without its resources, which breaks the screen while it renders. */
async function breakSheet(page: Page, characterId: string): Promise<() => Promise<void>> {
  const url = `${API_URL}/characters/${characterId}`;
  await page.route(url, async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { payload: { sheet: object } };
    body.payload.sheet = { ...body.payload.sheet, resources: null };
    await route.fulfill({ response, json: body });
  });
  return () => page.unroute(url);
}

test.describe("telas de erro", () => {
  test("uma ficha que quebra na Arena não derruba o mapa nem as outras janelas", async ({
    page,
  }) => {
    const { playerCharacterId } = e2eState();
    await loginAs(page, PLAYER);
    await openArena(page);
    await breakSheet(page, playerCharacterId);
    const sidebar = page.getByRole("complementary", { name: "Barra lateral da Arena" });
    await sidebar.getByRole("button", { name: new RegExp(`^${PLAYER.login}$`, "i") }).click();
    const window = page.getByRole("dialog", { name: /^Ficha/ });
    await expect(window.getByRole("alert")).toContainText("Esta parte não abriu");
    await expect(sidebar).toBeVisible();
    await expect(page.getByText("Mesa conectada")).toBeVisible();
    await window.getByRole("button", { name: /^Fechar/ }).click();
    await expect(window).toHaveCount(0);
  });

  test("uma página que quebra volta com Tentar de novo quando a causa passou", async ({ page }) => {
    const { playerCharacterId } = e2eState();
    await loginAs(page, PLAYER);
    const repair = await breakSheet(page, playerCharacterId);
    await page.goto(`/ficha/${playerCharacterId}`);
    await expect(
      page.getByRole("heading", { level: 1, name: "Esta tela parou de funcionar" }),
    ).toBeVisible();
    await repair();
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(page.locator("#sheet-tab-geral")).toBeVisible();
  });

  test("a página que quebra tem um caminho de volta para a mesa", async ({ page }) => {
    const { playerCharacterId } = e2eState();
    await loginAs(page, PLAYER);
    await breakSheet(page, playerCharacterId);
    await page.goto(`/ficha/${playerCharacterId}`);
    await page.getByRole("link", { name: "Ir para a mesa" }).click();
    await expect(page.getByText("Conectado", { exact: true })).toBeVisible();
  });

  test("um endereço que não existe leva de volta para a mesa", async ({ page }) => {
    await loginAs(page, PLAYER);
    await page.goto("/lugar-nenhum");
    await expect(
      page.getByRole("heading", { level: 1, name: "Página não encontrada" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Ir para a mesa" }).click();
    await expect(page.getByText("Conectado", { exact: true })).toBeVisible();
  });
});
