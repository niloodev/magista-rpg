import { expect, type Browser, type Page } from "@playwright/test";

import { GM } from "./env";
import { loginAs } from "./session";

/**
 * Shows an image of the library to the table (or to one player) from the GM's page.
 */
export async function showFromLibrary(
  gm: Page,
  imageName: string,
  title: string,
  onlyPlayer?: string,
) {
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

/**
 * Stops whatever is being shown: the API keeps showing the image after the test, and its bar would cover the
 * buttons of the next specs.
 */
export async function stopShowing(browser: Browser): Promise<void> {
  const gm = await (await browser.newContext()).newPage();
  await loginAs(gm, GM);
  await expect(gm.getByText("Conectado")).toBeVisible();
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
