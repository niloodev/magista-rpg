import { expect, type Page } from "@playwright/test";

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
