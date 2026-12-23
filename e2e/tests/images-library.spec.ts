import { expect, type Page } from "@playwright/test";

import { apiAs, payloadOf } from "../support/api";
import { GM, PLAYER } from "../support/env";
import { cleanImages, uniquePng, uploadImage } from "../support/images";
import { loginAs } from "../support/session";
import { test } from "../support/test";

const PREFIX = `E2E Biblioteca ${Date.now().toString(36)}`;

const tile = (page: Page, name: string) =>
  page.locator("li", { has: page.getByRole("button", { name, exact: true }) });

async function openLibrary(page: Page) {
  await loginAs(page, GM);
  await page.getByRole("link", { name: "Imagens" }).click();
  await page.waitForURL("**/mesa/imagens");
  await expect(
    page.getByRole("heading", { level: 1, name: "Biblioteca de imagens" }),
  ).toBeVisible();
  await expect(page.locator("[data-skeleton-region]")).toHaveCount(0);
}

test.describe.configure({ mode: "serial" });

test.describe("biblioteca de imagens", () => {
  test.afterAll(async () => {
    const gm = await apiAs(GM);
    const characters = await payloadOf<{ id: string; name: string }[]>(await gm.get("/characters"));
    for (const character of characters.filter((c) => c.name.startsWith(PREFIX)))
      await gm.delete(`/characters/${character.id}`);
    await cleanImages(gm, PREFIX);
    await gm.dispose();
  });

  test("o Mestre envia, organiza em pasta, renomeia, busca e exclui uma imagem", async ({
    page,
  }) => {
    await openLibrary(page);
    const name = `${PREFIX} cripta`;
    await page.locator("input[type=file]").setInputFiles({
      name: `${name}.png`,
      mimeType: "image/png",
      buffer: uniquePng(),
    });
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Nova pasta" }).click();
    const folderDialog = page.getByRole("dialog", { name: "Nova pasta" });
    await folderDialog.getByLabel("Nome da pasta").fill(`${PREFIX} Mapas`);
    await folderDialog.getByRole("button", { name: "Criar" }).click();
    await expect(page.getByRole("button", { name: `Abrir pasta ${PREFIX} Mapas` })).toBeVisible();

    await tile(page, name)
      .getByRole("button", { name: `Ações da imagem ${name}` })
      .click();
    await page.getByRole("menuitem", { name: "Mover" }).click();
    const moveDialog = page.getByRole("dialog", { name: "Mover imagem" });
    await moveDialog
      .getByLabel("Pasta de destino")
      .selectOption({ label: `\u00a0\u00a0${PREFIX} Mapas` });
    await moveDialog.getByRole("button", { name: "Mover" }).click();
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);

    await page.getByRole("button", { name: `Abrir pasta ${PREFIX} Mapas` }).click();
    await page.getByRole("button", { name, exact: true }).click();
    const details = page.getByRole("complementary", { name: "Detalhes da imagem" });
    await expect(details.getByRole("heading", { name })).toBeVisible();
    await details.getByRole("button", { name: `Renomear ${name}` }).click();
    const renameDialog = page.getByRole("dialog", { name: "Renomear" });
    await renameDialog.getByLabel("Nome da imagem").fill(`${PREFIX} altar`);
    await renameDialog.getByRole("button", { name: "Salvar" }).click();
    await expect(details.getByRole("heading", { name: `${PREFIX} altar` })).toBeVisible();

    await page.getByRole("button", { name: "Todas as imagens" }).click();
    await page.getByRole("searchbox", { name: "Buscar imagem por nome" }).fill(`${PREFIX} altar`);
    await expect(page.getByText("1 imagem encontrada")).toBeVisible();
    await page.getByRole("button", { name: `${PREFIX} altar`, exact: true }).click();

    await details.getByRole("button", { name: "Excluir" }).click();
    const confirm = page.getByRole("dialog", { name: `Excluir ${PREFIX} altar?` });
    await confirm.getByRole("button", { name: "Excluir" }).click();
    await expect(page.getByText("Nenhuma imagem encontrada.")).toBeVisible();
  });

  test("uma imagem em uso não pode ser excluída e mostra onde é usada", async ({ page }) => {
    const gm = await apiAs(GM);
    const image = await uploadImage(gm, `${PREFIX} rosto.png`);
    const character = await payloadOf<{ id: string }>(
      await gm.post("/characters", { data: { name: `${PREFIX} Ficha`, folderId: null } }),
    );
    await payloadOf(
      await gm.put(`/characters/${character.id}/images/avatar/asset`, {
        data: { assetId: image.id },
      }),
    );
    await gm.dispose();

    await openLibrary(page);
    await page.getByRole("searchbox", { name: "Buscar imagem por nome" }).fill(image.name);
    await tile(page, image.name)
      .getByRole("button", { name: `Ações da imagem ${image.name}` })
      .click();
    await page.getByRole("menuitem", { name: "Excluir" }).click();
    const dialog = page.getByRole("dialog", { name: `Excluir ${image.name}?` });
    await expect(dialog.getByText(`Avatar de ${PREFIX} Ficha`)).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Excluir" })).toBeDisabled();
  });

  test("em tela estreita, os detalhes da imagem abrem num modal", async ({ page }) => {
    const gm = await apiAs(GM);
    const image = await uploadImage(gm, `${PREFIX} estreita.png`);
    await gm.dispose();
    await page.setViewportSize({ width: 800, height: 900 });
    await openLibrary(page);
    await page.getByRole("searchbox", { name: "Buscar imagem por nome" }).fill(image.name);
    await page.getByRole("button", { name: image.name, exact: true }).click();
    const details = page.getByRole("dialog", { name: "Detalhes da imagem" });
    await expect(details.getByRole("button", { name: "Mostrar aos jogadores" })).toBeVisible();
    await details.getByRole("button", { name: "Fechar" }).click();
    await expect(details).toHaveCount(0);
  });

  test("em tela estreita, dá para selecionar várias imagens e ver o erro ao excluir", async ({
    page,
  }) => {
    const gm = await apiAs(GM);
    const first = await uploadImage(gm, `${PREFIX} par um.png`);
    const second = await uploadImage(gm, `${PREFIX} par dois.png`);
    await gm.dispose();
    await page.setViewportSize({ width: 800, height: 900 });
    await openLibrary(page);
    await page.getByRole("searchbox", { name: "Buscar imagem por nome" }).fill(`${PREFIX} par`);
    const details = page.getByRole("dialog", { name: "Detalhes da imagem" });
    const pick = (name: string) => page.getByRole("button", { name, exact: true });
    await pick(first.name).click({ modifiers: ["ControlOrMeta"] });
    await expect(details).toHaveCount(0);
    await pick(second.name).click({ modifiers: ["ControlOrMeta"] });
    const bar = page.getByRole("region", { name: "2 imagens selecionadas" });
    await expect(bar.getByRole("button", { name: "Mover" })).toBeVisible();
    await pick(first.name).click();
    await page.route(/\/images\/[^/]+$/, (route) =>
      route.request().method() === "DELETE" ? route.abort() : route.continue(),
    );
    await details.getByRole("button", { name: "Excluir" }).click();
    const confirm = page.getByRole("dialog", { name: `Excluir ${first.name}?` });
    await confirm.getByRole("button", { name: "Excluir" }).click();
    await expect(confirm.getByRole("alert")).toBeVisible();
  });

  test("o jogador não acessa a biblioteca", async ({ page }) => {
    await loginAs(page, PLAYER);
    await expect(page.getByRole("link", { name: "Imagens" })).toHaveCount(0);
    await page.goto("/mesa/imagens");
    await page.waitForURL("**/mesa");
    const player = await apiAs(PLAYER);
    expect((await player.get("/images")).status()).toBe(403);
    await player.dispose();
  });
});
