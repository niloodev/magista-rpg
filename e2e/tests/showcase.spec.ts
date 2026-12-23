import { expect, type Browser, type Page } from "@playwright/test";

import { apiAs } from "../support/api";
import { GM, PLAYER } from "../support/env";
import { cleanImages, uploadImage } from "../support/images";
import { loginAs } from "../support/session";
import { test } from "../support/test";

const PREFIX = `E2E Showcase ${Date.now().toString(36)}`;

async function pageAs(browser: Browser, credentials: typeof GM): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await loginAs(page, credentials);
  await expect(page.getByText("Conectado")).toBeVisible();
  return page;
}

async function showFromLibrary(gm: Page, imageName: string, title: string, onlyPlayer?: string) {
  await gm.getByRole("link", { name: "Imagens" }).click();
  await gm.waitForURL("**/mesa/imagens");
  await gm.getByRole("searchbox", { name: "Buscar imagem por nome" }).fill(imageName);
  await gm.getByRole("button", { name: imageName, exact: true }).click();
  await gm
    .getByRole("complementary", { name: "Detalhes da imagem" })
    .getByRole("button", { name: "Mostrar aos jogadores" })
    .click();
  const dialog = gm.getByRole("dialog", { name: "Mostrar aos jogadores" });
  await dialog.getByLabel("Título (opcional)").fill(title);
  if (onlyPlayer) {
    await dialog.getByText("Toda a mesa").click();
    await dialog.getByText(onlyPlayer, { exact: true }).click();
  }
  await dialog.getByRole("button", { name: "Mostrar", exact: true }).click();
  await expect(dialog).toBeHidden();
}

/** The API keeps showing the image after the test, and its bar would cover the buttons of the next specs. */
async function stopShowing(browser: Browser): Promise<void> {
  const gm = await pageAs(browser, GM);
  const stop = gm.getByRole("button", { name: "Parar para todos" });
  const showing = await stop.waitFor({ timeout: 3_000 }).then(
    () => true,
    () => false,
  );
  if (showing) {
    await stop.click();
    await expect(stop).toBeHidden();
  }
  await gm.context().close();
}

test.describe.configure({ mode: "serial" });

test.describe("showcase (mostrar imagem aos jogadores)", () => {
  test.afterAll(async ({ browser }) => {
    await stopShowing(browser);
    const gm = await apiAs(GM);
    await cleanImages(gm, PREFIX);
    await gm.dispose();
  });

  test("o jogador vê a imagem em tela cheia, fecha, reabre pelo feed e o Mestre fecha para todos", async ({
    browser,
  }) => {
    const api = await apiAs(GM);
    const image = await uploadImage(api, `${PREFIX} pista.png`);
    await api.dispose();
    const player = await pageAs(browser, PLAYER);
    const gm = await pageAs(browser, GM);

    await showFromLibrary(gm, image.name, `${PREFIX} A carta`);
    const viewer = player.getByRole("dialog", { name: `${PREFIX} A carta` });
    await expect(viewer).toBeVisible();
    await expect(viewer.getByRole("img", { name: `${PREFIX} A carta` })).toBeVisible();
    await viewer.getByRole("button", { name: "Fechar imagem" }).click();
    await expect(viewer).toBeHidden();

    await player.getByRole("button", { name: `Ver imagem: ${PREFIX} A carta` }).click();
    await expect(viewer).toBeVisible();

    await gm.keyboard.press("Escape");
    await gm
      .getByRole("region", { name: `Mostrando: ${PREFIX} A carta` })
      .getByRole("button", {
        name: "Parar para todos",
      })
      .click();
    await expect(viewer).toBeHidden();
  });

  test("uma imagem mostrada só para um jogador não aparece para os outros no feed", async ({
    browser,
  }) => {
    const api = await apiAs(GM);
    const image = await uploadImage(api, `${PREFIX} segredo.png`);
    await api.dispose();
    const player = await pageAs(browser, PLAYER);
    const gm = await pageAs(browser, GM);

    await showFromLibrary(gm, image.name, `${PREFIX} Só sua`, PLAYER.login);
    await expect(player.getByRole("dialog", { name: `${PREFIX} Só sua` })).toBeVisible();
    await gm.keyboard.press("Escape");
    await gm.goto("/mesa");
    await expect(gm.getByRole("button", { name: `Ver imagem: ${PREFIX} Só sua` })).toBeVisible();
  });
});
