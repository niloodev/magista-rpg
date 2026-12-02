import { expect } from "@playwright/test";

import { openArena } from "../support/arena";
import { apiAs, payloadOf } from "../support/api";
import { GM } from "../support/env";
import { cleanImages, uploadImage } from "../support/images";
import { loginAs } from "../support/session";
import { test } from "../support/test";

const PREFIX = `E2E Seletor ${Date.now().toString(36)}`;

interface Character {
  id: string;
  name: string;
  avatarUrl: string | null;
}

test.describe.configure({ mode: "serial" });

test.describe("escolher imagem da biblioteca", () => {
  test.afterAll(async () => {
    const gm = await apiAs(GM);
    const characters = await payloadOf<Character[]>(await gm.get("/characters"));
    for (const character of characters.filter((c) => c.name.startsWith(PREFIX)))
      await gm.delete(`/characters/${character.id}`);
    const library = await payloadOf<{ scenes: { id: string; name: string }[] }>(
      await gm.get("/arena/library"),
    );
    for (const scene of library.scenes.filter((s) => s.name.startsWith(PREFIX)))
      await gm.delete(`/arena/scenes/${scene.id}`);
    await cleanImages(gm, PREFIX);
    await gm.dispose();
  });

  test("o avatar de uma ficha vem da biblioteca, sem novo envio", async ({ page }) => {
    const gm = await apiAs(GM);
    const image = await uploadImage(gm, `${PREFIX} rosto.png`);
    const character = await payloadOf<Character>(
      await gm.post("/characters", { data: { name: `${PREFIX} Ficha`, folderId: null } }),
    );

    await loginAs(page, GM);
    await page.getByRole("button", { name: `Ações de ${PREFIX} Ficha`, exact: true }).click();
    await page.getByRole("menuitem", { name: "Imagens" }).click();
    const dialog = page.getByRole("dialog", { name: "Imagens" });
    await dialog.getByRole("button", { name: /^Escolher imagem\W*Avatar$/ }).click();
    const picker = page.getByRole("dialog", { name: "Escolher avatar da biblioteca" });
    await picker.getByRole("searchbox", { name: "Buscar imagem por nome" }).fill(image.name);
    await picker.getByRole("button", { name: image.name, exact: true }).click();
    await picker.getByRole("button", { name: "Usar imagem" }).click();
    await expect(picker).toBeHidden();
    await expect(dialog.getByText(image.name, { exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "Salvar imagens" }).click();
    await expect(dialog).toBeHidden();

    await expect
      .poll(async () => {
        const all = await payloadOf<Character[]>(await gm.get("/characters"));
        return all.find((c) => c.id === character.id)?.avatarUrl;
      })
      .toBe(image.url);
    await gm.dispose();
  });

  test("uma cena nova nasce com o mapa escolhido na biblioteca", async ({ page }) => {
    const gm = await apiAs(GM);
    const image = await uploadImage(gm, `${PREFIX} mapa.png`);
    await gm.dispose();

    await loginAs(page, GM);
    await openArena(page);
    await page.getByRole("tab", { name: "Mapas" }).click();
    await page.getByRole("button", { name: "Nova cena" }).click();
    const dialog = page.getByRole("dialog", { name: "Nova cena" });
    await dialog.getByRole("button", { name: /^Escolher imagem\W*Mapa$/ }).click();
    const picker = page.getByRole("dialog", { name: "Escolher mapa da biblioteca" });
    await picker.getByRole("searchbox", { name: "Buscar imagem por nome" }).fill(image.name);
    await picker.getByRole("button", { name: image.name, exact: true }).dblclick();
    await expect(picker).toBeHidden();
    await expect(dialog.getByLabel("Nome da cena")).toHaveValue(image.name);
    await dialog.getByRole("button", { name: "Criar" }).click();
    await expect(page.getByRole("heading", { level: 1, name: image.name })).toBeVisible();

    const check = await apiAs(GM);
    const library = await payloadOf<{ scenes: { name: string; mapUrl: string | null }[] }>(
      await check.get("/arena/library"),
    );
    expect(library.scenes.find((scene) => scene.name === image.name)?.mapUrl).toBe(image.url);
    await check.dispose();
  });
});
