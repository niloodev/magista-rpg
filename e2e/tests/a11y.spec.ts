import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { settleAnimations } from "../support/animations";
import { apiAs } from "../support/api";
import { GM, PLAYER } from "../support/env";
import { cleanImages, uploadImage } from "../support/images";
import { e2eState } from "../support/fixtures";
import { loginAs, openSheet } from "../support/session";

const TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"];

async function violations(page: Page) {
  await settleAnimations(page);
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return results.violations.map(
    (violation) => `${violation.id}: ${violation.nodes[0]?.target.join(" ")}`,
  );
}

test.describe("acessibilidade (axe, WCAG 2.1 AA)", () => {
  test("login", async ({ page }) => {
    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    expect(await violations(page)).toEqual([]);
  });

  test("recuperação de senha e confirmação de e-mail", async ({ page }) => {
    const token = "a".repeat(43);
    for (const path of [
      "/esqueci-senha",
      "/redefinir-senha",
      `/redefinir-senha#token=${token}`,
      `/confirmar-email#token=${token}`,
    ]) {
      await page.goto("about:blank");
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await violations(page), path).toEqual([]);
    }
  });

  test("todas as abas da ficha e um modal aberto", async ({ page }) => {
    await loginAs(page, PLAYER);
    await openSheet(page, e2eState().playerCharacterId);
    for (const tab of ["geral", "habilidades", "inventario", "tracos"]) {
      await page.locator(`#sheet-tab-${tab}`).click();
      expect(await violations(page), `aba ${tab}`).toEqual([]);
    }
    await page.getByRole("button", { name: "Editar identidade" }).click();
    expect(await violations(page), "modal").toEqual([]);
  });

  test("perfil aberto na mesa", async ({ page }) => {
    await loginAs(page, PLAYER);
    await page.getByRole("button", { name: "Perfil" }).click();
    await expect(page.getByRole("dialog", { name: "Perfil" })).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  test("jornal", async ({ page }) => {
    await loginAs(page, GM);
    await page.goto("/mesa/jornal");
    await expect(page.locator("[data-skeleton-region]")).toHaveCount(0);
    expect(await violations(page), "página").toEqual([]);
    await page.getByRole("button", { name: "Novo documento" }).click();
    await expect(page.getByRole("dialog", { name: "Novo documento" })).toBeVisible();
    expect(await violations(page), "novo documento").toEqual([]);
  });

  test("biblioteca de imagens, seletor e mostrar aos jogadores", async ({ page }) => {
    const prefix = `E2E A11y ${Date.now().toString(36)}`;
    const gm = await apiAs(GM);
    const image = await uploadImage(gm, `${prefix}.png`);
    await loginAs(page, GM);
    await page.goto("/mesa/imagens");
    await expect(page.locator("[data-skeleton-region]")).toHaveCount(0);
    await page.getByRole("button", { name: image.name, exact: true }).click();
    expect(await violations(page), "página").toEqual([]);
    await page
      .getByRole("complementary", { name: "Detalhes da imagem" })
      .getByRole("button", { name: "Mostrar aos jogadores" })
      .click();
    await expect(page.getByRole("dialog", { name: "Mostrar aos jogadores" })).toBeVisible();
    expect(await violations(page), "mostrar").toEqual([]);
    await page.keyboard.press("Escape");
    await page.getByRole("link", { name: "Voltar para a mesa" }).click();
    await page.getByRole("button", { name: "Nova ficha", exact: true }).click();
    await page.getByRole("button", { name: /^Escolher imagem\W*Avatar$/ }).click();
    await expect(page.getByRole("dialog", { name: "Escolher avatar da biblioteca" })).toBeVisible();
    await expect(page.locator("[data-skeleton-region]")).toHaveCount(0);
    expect(await violations(page), "seletor").toEqual([]);
    await cleanImages(gm, prefix);
    await gm.dispose();
  });

  test("abas navegáveis pelo teclado", async ({ page }) => {
    await loginAs(page, PLAYER);
    await openSheet(page, e2eState().playerCharacterId);
    await page.locator("#sheet-tab-geral").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#sheet-tab-habilidades")).toBeFocused();
    await expect(page.locator("#sheet-tab-habilidades")).toHaveAttribute("aria-selected", "true");
  });
});
