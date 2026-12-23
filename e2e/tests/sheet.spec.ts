import { expect } from "@playwright/test";

import { apiAs, payloadOf } from "../support/api";
import {
  controlConnection,
  RECONNECT_TEST_TIMEOUT_MS,
  RECONNECT_TIMEOUT_MS,
} from "../support/connection";
import { GM, PLAYER } from "../support/env";
import { e2eState } from "../support/fixtures";
import { loginAs, openSheet } from "../support/session";
import { test } from "../support/test";

test.describe("ficha", () => {
  test("o Mestre vê todas as fichas e o jogador só as liberadas para ele", async ({ browser }) => {
    const gm = await (await browser.newContext()).newPage();
    await loginAs(gm, GM);
    await expect(gm.locator("a[href^='/ficha/']").first()).toBeVisible();
    expect(await gm.locator("a[href^='/ficha/']").count()).toBeGreaterThan(1);
    const player = await (await browser.newContext()).newPage();
    await loginAs(player, PLAYER);
    await expect(player.locator("a[href^='/ficha/']").first()).toBeVisible();
    expect(await player.locator("a[href^='/ficha/']").count()).toBeLessThan(
      await gm.locator("a[href^='/ficha/']").count(),
    );
  });

  test("atributo recalcula modificador, CD e perícias e salva sozinho", async ({ page }) => {
    const { playerCharacterId } = e2eState();
    await loginAs(page, PLAYER);
    await openSheet(page, playerCharacterId);
    const forca = page.getByRole("group", { name: "Força" });
    await forca.getByRole("textbox", { name: "Valor de Força" }).fill("16");
    await expect(forca.getByRole("button", { name: /Rolar teste de Força/ })).toContainText("+3");
    await expect(page.getByText("Salvo")).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("group", { name: "Força" }).getByRole("textbox", { name: "Valor de Força" }),
    ).toHaveValue("16");
  });

  test("fechar a página logo depois de editar não perde a alteração", async ({ page, context }) => {
    const { playerCharacterId } = e2eState();
    await loginAs(page, PLAYER);
    await openSheet(page, playerCharacterId);
    const constitution = (target: typeof page) =>
      target.getByRole("textbox", { name: "Valor de Constituição" });
    await constitution(page).fill("17");
    await page.close({ runBeforeUnload: true });
    const reopened = await context.newPage();
    await expect(async () => {
      await openSheet(reopened, playerCharacterId);
      await expect(constitution(reopened)).toHaveValue("17", { timeout: 2000 });
    }).toPass({ timeout: 30_000 });
  });

  test("o que foi editado durante uma queda é salvo sozinho quando a conexão volta", async ({
    page,
  }) => {
    test.setTimeout(RECONNECT_TEST_TIMEOUT_MS);
    const { playerCharacterId } = e2eState();
    const connection = await controlConnection(page);
    await loginAs(page, PLAYER);
    await openSheet(page, playerCharacterId);
    await connection.drop();
    await page.getByRole("textbox", { name: "Valor de Destreza" }).fill("15");
    await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
    await connection.restore();
    await expect(page.getByText("Mesa conectada")).toBeVisible({ timeout: RECONNECT_TIMEOUT_MS });
    await expect(page.getByText("Salvo", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Valor de Destreza" })).toHaveValue("15");
  });

  test("a edição feita durante uma queda é salva mesmo com a ficha já fechada", async ({
    page,
  }) => {
    test.setTimeout(RECONNECT_TEST_TIMEOUT_MS);
    const { playerCharacterId } = e2eState();
    const connection = await controlConnection(page);
    await loginAs(page, PLAYER);
    await openSheet(page, playerCharacterId);
    await connection.drop();
    await page.getByRole("textbox", { name: "Valor de Carisma" }).fill("14");
    await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
    await page.getByRole("link", { name: "Voltar para a mesa" }).click();
    await page.waitForURL("**/mesa");
    const saved = page.waitForResponse(
      (response) => response.request().method() === "PUT" && response.ok(),
      { timeout: RECONNECT_TIMEOUT_MS },
    );
    await connection.restore();
    await saved;
    await openSheet(page, playerCharacterId);
    await expect(page.getByRole("textbox", { name: "Valor de Carisma" })).toHaveValue("14");
  });

  test("não rola com a ficha que não conseguiu salvar", async ({ page }) => {
    await loginAs(page, PLAYER);
    await openSheet(page, e2eState().playerCharacterId);
    let refused = 0;
    await page.route(/\/characters\/[^/]+\/sheet$/, async (route) => {
      await route.abort();
      refused += 1;
    });
    await page.getByRole("textbox", { name: "Valor de Força" }).fill("12");
    await page.getByRole("button", { name: /Rolar teste de Força/ }).click();
    await expect(page.getByText(/a ação não foi feita/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Fechar (Esc)" })).toHaveCount(0);
    await page.getByRole("button", { name: "Fechar aviso" }).click();
    await expect(page.getByText(/a ação não foi feita/)).toHaveCount(0);
    await expect
      .poll(() => refused, { message: "a rolagem e o autosave falham" })
      .toBeGreaterThan(1);
    await page.unroute(/\/characters\/[^/]+\/sheet$/);
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(page.getByText("Salvo", { exact: true })).toBeVisible();
  });

  test("com a mesa conectada, a ficha mostra o ping até o servidor", async ({ page }) => {
    await loginAs(page, PLAYER);
    await openSheet(page, e2eState().playerCharacterId);
    await expect(page.getByText(/^Ping: \d+(\+)? ms$/)).toBeAttached({ timeout: 8000 });
  });

  test("jogador não abre a ficha de outro personagem", async ({ page }) => {
    const { otherCharacterId } = e2eState();
    await loginAs(page, PLAYER);
    await page.goto(`/ficha/${otherCharacterId}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Você não tem acesso a esta ficha.",
    );
  });

  test("edição do Mestre chega ao vivo na tela do jogador", async ({ browser }) => {
    const { playerCharacterId } = e2eState();
    const player = await (await browser.newContext()).newPage();
    await loginAs(player, PLAYER);
    await openSheet(player, playerCharacterId);
    const gm = await (await browser.newContext()).newPage();
    await loginAs(gm, GM);
    await openSheet(gm, playerCharacterId);
    await gm.getByRole("button", { name: "Editar identidade" }).click();
    await gm.locator("dialog[open] input[id$='-variant']").fill("Variação ao vivo");
    await gm.locator("dialog[open] button[type=submit]").click();
    await expect(player.locator("dt:text-is('Variação') + dd")).toHaveText("Variação ao vivo");
  });
  test("salvamento com versão de base antiga é recusado com 409, mesmo mexendo em campo do Mestre", async () => {
    const { playerCharacterId } = e2eState();
    const api = await apiAs(PLAYER);
    const url = `/characters/${playerCharacterId}`;
    const current = await payloadOf<{
      sheet: { identity: Record<string, unknown> };
      updatedAt: string;
    }>(await api.get(url));
    const first = await api.put(`${url}/sheet`, {
      data: { sheet: current.sheet, baseUpdatedAt: current.updatedAt },
    });
    expect(first.status()).toBe(200);
    const repeated = await api.put(`${url}/sheet`, {
      data: { sheet: current.sheet, baseUpdatedAt: current.updatedAt },
    });
    expect(repeated.status()).toBe(409);
    const staleGmChange = await api.put(`${url}/sheet`, {
      data: {
        sheet: { ...current.sheet, identity: { ...current.sheet.identity, level: 50 } },
        baseUpdatedAt: current.updatedAt,
      },
    });
    expect(staleGmChange.status()).toBe(409);
    await api.dispose();
  });
});

test.describe("ficha: dano e cura", () => {
  test("o jogador digita o dano e a cura, e a conta respeita o zero", async ({ page }) => {
    await loginAs(page, PLAYER);
    await openSheet(page, e2eState().playerCharacterId);
    const current = page.getByRole("textbox", { name: "Sanidade atual" });
    await current.fill("5");
    const open = page.getByRole("button", { name: "Dano ou cura em Sanidade", exact: true });
    await open.click();
    const dialog = page.getByRole("dialog", { name: "Dano ou cura em Sanidade" });
    await dialog.getByLabel("Quanto").fill("2");
    await expect(dialog.getByText("fica 3")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(dialog).toHaveCount(0);
    await expect(current).toHaveValue("3");
    await open.click();
    await dialog.getByLabel("Quanto").fill("1");
    await dialog.getByRole("button", { name: "Cura" }).click();
    await expect(current).toHaveValue("4");
    await open.click();
    await dialog.getByLabel("Quanto").fill("99");
    await dialog.getByRole("button", { name: "Dano" }).click();
    await expect(current).toHaveValue("0");
    await expect(page.getByText("Salvo", { exact: true })).toBeVisible();
  });

  test("no celular, vida e abas ficam à mão ao rolar e as ações estão no menu", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAs(page, PLAYER);
    await openSheet(page, e2eState().playerCharacterId);
    await page.mouse.move(195, 600);
    await page.mouse.wheel(0, 1500);
    await expect(page.getByRole("tab", { name: "Inventário" })).toBeInViewport();
    await page.getByRole("button", { name: /^Vida .*Dano ou cura em Vida$/ }).click();
    await expect(page.getByRole("dialog", { name: "Dano ou cura em Vida" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.mouse.wheel(0, -3000);
    await page.getByRole("button", { name: /^Ações de/ }).click();
    await page.getByRole("menuitem", { name: "Editar identidade" }).click();
    await expect(page.getByRole("dialog", { name: "Editar identidade" })).toBeVisible();
  });
});
