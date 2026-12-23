import { expect, type Browser, type Page } from "@playwright/test";

import { apiAs } from "../support/api";
import { openArena } from "../support/arena";
import { GM, PLAYER } from "../support/env";
import { cleanJournal, createJournalDocument, createJournalFolder } from "../support/journal";
import { loginAs } from "../support/session";
import { test } from "../support/test";

const PREFIX = `E2E Jornal ${Date.now().toString(36)}`;

async function pageAs(browser: Browser, credentials: typeof GM): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await loginAs(page, credentials);
  await expect(page.getByText("Conectado")).toBeVisible();
  return page;
}

async function openJournal(page: Page) {
  await page.getByRole("link", { name: "Jornal" }).click();
  await page.waitForURL("**/mesa/jornal");
  await expect(page.locator("[data-skeleton-region]")).toHaveCount(0);
}

async function chooseOnlyPlayer(page: Page, everyoneLabel: string) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("checkbox", { name: everyoneLabel }).setChecked(false);
  await dialog.getByRole("checkbox", { name: PLAYER.login }).setChecked(true);
}

test.describe.configure({ mode: "serial" });

test.describe("jornal (documentos da sessão)", () => {
  test.afterAll(async () => {
    const gm = await apiAs(GM);
    await cleanJournal(gm, PREFIX);
    await gm.dispose();
  });

  test("o jogador só vê o que o Mestre libera, sem as notas do Mestre", async ({ browser }) => {
    const api = await apiAs(GM);
    const letter = await createJournalDocument(api, {
      name: `${PREFIX} Carta`,
      body: "Encontrem-me no **porto** ao anoitecer.",
      gmNotes: "O duque mente.",
    });
    const folder = await createJournalFolder(api, `${PREFIX} Pasta secreta`);
    await createJournalDocument(api, { name: `${PREFIX} Segredo`, folderId: folder.id });
    await api.dispose();

    const player = await pageAs(browser, PLAYER);
    await openJournal(player);
    await expect(player.getByRole("button", { name: `Abrir ${letter.name}` })).toHaveCount(0);
    await expect(player.getByText(folder.name)).toHaveCount(0);

    const gm = await pageAs(browser, GM);
    await openJournal(gm);
    const search = gm.getByRole("searchbox", { name: "Buscar documento pelo nome" });
    await search.fill(`${PREFIX} segredo`);
    await expect(gm.getByText("1 documento encontrado")).toBeVisible();
    await expect(gm.getByRole("button", { name: `Abrir ${PREFIX} Segredo` })).toBeVisible();
    await expect(gm.getByText(folder.name, { exact: true })).toBeVisible();
    await search.fill("");
    await gm.getByRole("button", { name: `Ações de ${letter.name}` }).click();
    await gm.getByRole("menuitem", { name: "Quem vê" }).click();
    await chooseOnlyPlayer(gm, "Todos os jogadores");
    await gm.getByRole("button", { name: "Salvar acesso" }).click();
    await expect(gm.getByRole("dialog")).toBeHidden();

    await player.getByRole("button", { name: `Abrir ${letter.name}` }).click();
    const reader = player.getByRole("region", { name: "Documento aberto" });
    await expect(reader.getByRole("heading", { name: letter.name })).toBeVisible();
    await expect(reader.getByText("porto")).toBeVisible();
    await expect(reader.getByText("O duque mente.")).toHaveCount(0);
    await expect(player.getByText(folder.name)).toHaveCount(0);

    await gm.getByRole("button", { name: `Abrir ${letter.name}` }).click();
    await expect(gm.getByText("O duque mente.")).toBeVisible();
  });

  test("revelar abre o documento em destaque, dá acesso e deixa um cartão no feed", async ({
    browser,
  }) => {
    const api = await apiAs(GM);
    const map = await createJournalDocument(api, {
      name: `${PREFIX} Mapa rasgado`,
      body: "Um X marca a cripta.",
    });
    await api.dispose();

    const player = await pageAs(browser, PLAYER);
    const gm = await pageAs(browser, GM);
    await openJournal(gm);
    await gm.getByRole("button", { name: `Ações de ${map.name}` }).click();
    await gm.getByRole("menuitem", { name: "Revelar" }).click();
    await chooseOnlyPlayer(gm, "Toda a mesa");
    await gm.getByRole("dialog").getByRole("button", { name: "Revelar", exact: true }).click();
    await expect(gm.getByText("Documento revelado.")).toBeVisible();

    const spotlight = player.getByRole("dialog", { name: map.name });
    await expect(spotlight).toBeVisible();
    await expect(spotlight.getByText("Revelado pelo Mestre")).toBeVisible();
    await expect(spotlight.getByText("Um X marca a cripta.")).toBeVisible();
    await spotlight.getByRole("button", { name: "Fechar", exact: true }).last().click();
    await expect(spotlight).toBeHidden();

    await player.getByRole("button", { name: `Abrir documento: ${map.name}` }).click();
    await expect(spotlight).toBeVisible();
    await player.keyboard.press("Escape");

    await openJournal(player);
    await expect(player.getByRole("button", { name: `Abrir ${map.name}` })).toBeVisible();
  });

  test("o Mestre muda o título e exclui um documento pela árvore, e ele some do Jornal do jogador", async ({
    browser,
  }) => {
    const api = await apiAs(GM);
    const { id, name } = await createJournalDocument(api, { name: `${PREFIX} Rascunho` });
    await api.put(`/journal/${id}/access`, { data: { all: true, accountIds: [] } });
    await api.dispose();
    const renamed = `${PREFIX} Decreto`;
    const player = await pageAs(browser, PLAYER);
    await openJournal(player);
    await expect(player.getByRole("button", { name: `Abrir ${name}` })).toBeVisible();

    const gm = await pageAs(browser, GM);
    await openJournal(gm);
    await gm.getByRole("button", { name: `Ações de ${name}` }).click();
    await gm.getByRole("menuitem", { name: "Editar" }).click();
    const edit = gm.getByRole("dialog", { name: "Editar documento" });
    await edit.getByLabel("Título").fill(renamed);
    await edit.getByRole("button", { name: "Salvar" }).click();
    await expect(edit).toBeHidden();
    await expect(player.getByRole("button", { name: `Abrir ${renamed}` })).toBeVisible();

    await gm.getByRole("button", { name: `Ações de ${renamed}` }).click();
    await gm.getByRole("menuitem", { name: "Excluir" }).click();
    const confirm = gm.getByRole("dialog", { name: `Excluir ${renamed}?` });
    await confirm.getByRole("button", { name: "Excluir" }).click();
    await expect(gm.getByRole("button", { name: `Abrir ${renamed}` })).toHaveCount(0);
    await expect(player.getByRole("button", { name: `Abrir ${renamed}` })).toHaveCount(0);
  });

  test("o clique direito numa linha abre o menu de opções dela", async ({ page }) => {
    const api = await apiAs(GM);
    const document = await createJournalDocument(api, { name: `${PREFIX} Bilhete` });
    await api.dispose();

    await loginAs(page, GM);
    await openJournal(page);
    await page.getByRole("button", { name: `Abrir ${document.name}` }).click({ button: "right" });
    const menu = page.getByRole("menu", { name: `Ações de ${document.name}` });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "Abrir" })).toBeFocused();
    await expect(menu.getByRole("menuitem", { name: "Quem vê" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  });

  test("na Arena, a aba Jornal abre o documento numa janela", async ({ page }) => {
    const api = await apiAs(GM);
    const name = `${PREFIX} Diário`;
    const document = await createJournalDocument(api, { name, body: "Dia 1: chuva." });
    await api.put(`/journal/${document.id}/access`, { data: { all: true, accountIds: [] } });
    await api.dispose();

    await loginAs(page, PLAYER);
    await openArena(page);
    const sidebar = page.getByRole("complementary", { name: "Barra lateral da Arena" });
    await sidebar.getByRole("tab", { name: "Jornal" }).click();
    await sidebar.getByRole("button", { name: `Abrir ${name}` }).click();
    const window = page.getByRole("dialog", { name: `Documento: ${name}` });
    await expect(window).toBeVisible();
    await expect(window.getByText("Dia 1: chuva.")).toBeVisible();
    await window.getByRole("button", { name: `Fechar ${name}` }).click();
    await expect(window).toBeHidden();
  });
});
