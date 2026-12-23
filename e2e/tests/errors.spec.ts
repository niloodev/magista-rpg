import { expect, test, type Page, type Route } from "@playwright/test";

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

  test("falha ao salvar aparece à vista, longe do topo, e Tentar de novo salva", async ({
    page,
  }) => {
    const { playerCharacterId } = e2eState();
    await loginAs(page, PLAYER);
    await page.goto(`/ficha/${playerCharacterId}`);
    await expect(page.locator("#sheet-tab-geral")).toBeVisible();
    await expect(page).toHaveTitle(/^(?!Ficha).+ · Magista$/);
    const url = `${API_URL}/characters/${playerCharacterId}/**`;
    const offline = (route: Route) =>
      route.request().method() === "GET" ? route.fallback() : route.abort();
    await page.route(url, offline);
    await page.getByRole("button", { name: "Aumentar Aberturas" }).first().click();
    const retry = page.getByRole("alert").getByRole("button", { name: "Tentar de novo" });
    await expect(retry).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
    await expect(retry).toBeInViewport();
    await page.unroute(url, offline);
    await retry.click();
    await expect(retry).toHaveCount(0);
    await expect(page.getByText("Salvo")).toBeVisible();
    await page.getByRole("button", { name: "Diminuir Aberturas" }).first().click();
    await expect(page.getByText("Salvo")).toBeVisible();
  });

  test("ficha e biblioteca que não carregam voltam com Tentar de novo", async ({ page }) => {
    const { playerCharacterId } = e2eState();
    await loginAs(page, PLAYER);
    const fail = (route: Route) => route.abort();
    const sheetUrl = `${API_URL}/characters/${playerCharacterId}`;
    await page.route(sheetUrl, fail);
    await page.goto(`/ficha/${playerCharacterId}`);
    const reload = page.getByRole("button", { name: "Tentar de novo" });
    await expect(reload).toBeVisible();
    await expect(page.getByRole("link", { name: "Voltar para a mesa" })).toBeVisible();
    await page.unroute(sheetUrl, fail);
    await reload.click();
    await expect(page.locator("#sheet-tab-geral")).toBeVisible();

    const libraryUrl = `${API_URL}/characters`;
    await page.route(libraryUrl, fail);
    await page.goto("/mesa");
    const retry = page.getByRole("alert").getByRole("button", { name: "Tentar de novo" });
    await expect(retry).toBeVisible();
    await page.unroute(libraryUrl, fail);
    await retry.click();
    await expect(page.getByRole("list", { name: "Suas fichas" })).toBeVisible();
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
