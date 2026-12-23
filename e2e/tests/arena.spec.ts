import AxeBuilder from "@axe-core/playwright";
import { expect, type APIRequestContext, type Page } from "@playwright/test";

import { apiAs, payloadOf } from "../support/api";
import {
  createArenaScene,
  openArena,
  openTokenMenu,
  readArena,
  setLiveScene,
  type ArenaToken,
} from "../support/arena";
import {
  controlConnection,
  RECONNECT_TEST_TIMEOUT_MS,
  RECONNECT_TIMEOUT_MS,
} from "../support/connection";
import { GM, PLAYER } from "../support/env";
import { e2eState } from "../support/fixtures";
import { loginAs } from "../support/session";
import { test } from "../support/test";

const SCENE = "Arena de teste";

const ROLLS_PANEL = 340;

const SIDEBAR = 360;

/** Middle of the map between the two open panels, where "Meus tokens" centers a token. */
function mapCenter(page: Page): { x: number; y: number } {
  const viewport = page.viewportSize() ?? { width: 1440, height: 900 };
  return {
    x: ROLLS_PANEL + (viewport.width - ROLLS_PANEL - SIDEBAR) / 2,
    y: 56 + (viewport.height - 56) / 2,
  };
}

test.describe("arena", () => {
  let gm: APIRequestContext;
  let player: APIRequestContext;
  let previousLive: string | null = null;
  let sceneId = "";
  let own: ArenaToken;

  test.beforeAll(async () => {
    gm = await apiAs(GM);
    player = await apiAs(PLAYER);
    previousLive = (await readArena(gm)).activeSceneId;
    const { playerCharacterId, otherCharacterId } = e2eState();
    const created = await createArenaScene(gm, SCENE, [
      { characterId: playerCharacterId, x: 600, y: 400, size: 160 },
      { characterId: otherCharacterId, x: 900, y: 500 },
      { name: "Lobo", x: 300, y: 300 },
      { name: "Emboscada", x: 200, y: 600, hidden: true },
    ]);
    sceneId = created.sceneId;
    const first = created.tokens[0];
    if (!first) throw new Error("Token do jogador não foi criado");
    own = first;
    await setLiveScene(gm, sceneId);
  });

  test.afterAll(async () => {
    await setLiveScene(gm, previousLive);
    await gm.delete(`/arena/scenes/${sceneId}`);
    await gm.dispose();
    await player.dispose();
  });

  test("o jogador vê a cena no ar sem os tokens ocultos e só controla o seu", async ({ page }) => {
    await loginAs(page, PLAYER);
    await openArena(page);
    await expect(page.getByRole("heading", { level: 1, name: SCENE })).toBeVisible();
    await expect(
      page.getByRole("application", { name: `Mapa da cena ${SCENE}, 3 tokens` }),
    ).toBeVisible();
    const tray = page.getByRole("navigation", { name: "Meus tokens" });
    await expect(tray.getByRole("button")).toHaveCount(1);
    await expect(tray.getByRole("button", { name: own.name })).toBeVisible();
    const view = await readArena(player);
    expect(view.tokens.map((token) => token.name)).not.toContain("Emboscada");
  });

  test("o jogador move o próprio token pelo teclado", async ({ page }) => {
    await loginAs(page, PLAYER);
    await openArena(page);
    const before = (await readArena(gm, sceneId)).tokens.find((token) => token.id === own.id);
    await page.getByRole("navigation", { name: "Meus tokens" }).getByRole("button").click();
    const stage = page.getByRole("application", { name: /Mapa da cena/ });
    await stage.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(page.getByText(`${own.name} movido.`)).toBeAttached();
    await expect
      .poll(async () => (await readArena(gm, sceneId)).tokens.find((token) => token.id === own.id))
      .toMatchObject({ x: (before?.x ?? 0) + 20, y: (before?.y ?? 0) + 50 });
  });

  test("com a conexão lenta, as setas não perdem passo", async ({ page }) => {
    await page.routeWebSocket(/socket\.io/, (ws) => {
      const server = ws.connectToServer();
      server.onMessage((message) => void setTimeout(() => ws.send(message), 500));
    });
    await loginAs(page, PLAYER);
    await openArena(page);
    const spot = async () =>
      (await readArena(gm, sceneId)).tokens.find((token) => token.id === own.id)?.x;
    const before = (await spot()) ?? 0;
    await page.getByRole("navigation", { name: "Meus tokens" }).getByRole("button").click();
    await page.getByRole("application", { name: /Mapa da cena/ }).focus();
    for (let round = 0; round < 3; round += 1) {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(600);
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(300);
    }
    await expect.poll(spot).toBe(before + 60);
    await page.waitForTimeout(1200);
    expect(await spot()).toBe(before + 60);
  });

  test("ao reconectar, a Arena mostra o que mudou na cena durante a queda", async ({ page }) => {
    test.setTimeout(RECONNECT_TEST_TIMEOUT_MS);
    const connection = await controlConnection(page);
    await loginAs(page, PLAYER);
    await openArena(page);
    const seen = (await readArena(player)).tokens.length;
    const board = (count: number) =>
      page.getByRole("application", { name: `Mapa da cena ${SCENE}, ${count} tokens` });
    await expect(board(seen)).toBeVisible();
    await connection.drop();
    await expect(page.getByText("Mesa conectada")).toBeHidden();
    const { token } = await payloadOf<{ token: ArenaToken }>(
      await gm.post(`/arena/scenes/${sceneId}/tokens`, { data: { name: "Corvo", x: 100, y: 100 } }),
    );
    await page.waitForTimeout(500);
    await expect(board(seen)).toBeVisible();
    await connection.restore();
    await expect(board(seen + 1)).toBeVisible({ timeout: RECONNECT_TIMEOUT_MS });
    await gm.delete(`/arena/tokens/${token.id}`);
    await expect(board(seen)).toBeVisible();
  });

  test("se o mapa não baixa, a Arena avisa e oferece recarregar", async ({ page }) => {
    await loginAs(page, PLAYER);
    const renderer = /arenaRenderer/i;
    await page.route(renderer, (route) => route.abort());
    await page.getByRole("link", { name: "Arena" }).click();
    await expect(page.getByRole("heading", { name: "O mapa não carregou" })).toBeVisible({
      timeout: 40_000,
    });
    await page.unroute(renderer);
    await page.getByRole("button", { name: "Recarregar" }).click();
    await expect(page.getByRole("application", { name: /Mapa da cena/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "O mapa não carregou" })).toHaveCount(0);
  });

  test("o jogador arrasta o próprio token com o mouse", async ({ page }) => {
    await loginAs(page, PLAYER);
    await openArena(page);
    const before = (await readArena(gm, sceneId)).tokens.find((token) => token.id === own.id);
    await page.getByRole("navigation", { name: "Meus tokens" }).getByRole("button").click();
    const center = mapCenter(page);
    await page.mouse.move(center.x, center.y);
    await page.mouse.down();
    await page.mouse.move(center.x + 60, center.y + 40, { steps: 6 });
    await page.mouse.move(center.x + 120, center.y + 80, { steps: 6 });
    await page.mouse.up();
    await expect
      .poll(
        async () => (await readArena(gm, sceneId)).tokens.find((token) => token.id === own.id)?.x,
      )
      .toBeGreaterThan((before?.x ?? 0) + 20);
  });

  test("no toque, segurar o token abre o menu com o foco nele e arrastar move o token", async ({
    page,
  }) => {
    await loginAs(page, PLAYER);
    await openArena(page);
    await page.getByRole("navigation", { name: "Meus tokens" }).getByRole("button").click();
    const center = mapCenter(page);
    const session = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x = center.x) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y: center.y }],
      });

    await touch("touchStart");
    const menu = page.getByRole("menu", { name: /^Ações de/ });
    await expect(menu).toBeVisible();
    await touch("touchEnd");
    await page.waitForTimeout(300);
    await expect(menu.getByRole("menuitem").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);

    const stored = async () =>
      (await readArena(gm, sceneId)).tokens.find((token) => token.id === own.id)?.x ?? 0;
    const before = await stored();
    await touch("touchStart");
    for (let step = 1; step <= 6; step += 1) await touch("touchMove", center.x - step * 15);
    await touch("touchEnd");
    await expect.poll(stored).toBeLessThan(before - 20);
    await expect(menu).toHaveCount(0);
  });

  test("numa tela estreita a Arena mostra um painel lateral por vez", async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 800 });
    await loginAs(page, PLAYER);
    await openArena(page);
    const rolls = page.getByRole("complementary", { name: "Rolagens da mesa" });
    const sidebar = page.getByRole("complementary", { name: "Barra lateral da Arena" });
    await expect(sidebar).toBeVisible();
    await expect(rolls).toHaveCount(0);
    await page.getByRole("button", { name: "Abrir rolagens" }).click();
    await expect(rolls).toBeVisible();
    await expect(sidebar).toHaveCount(0);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(rolls).toBeVisible();
  });

  test("o Mestre vê os ocultos e a cena sai do ar ao vivo para o jogador", async ({ browser }) => {
    const gmPage = await (await browser.newContext()).newPage();
    await loginAs(gmPage, GM);
    await openArena(gmPage);
    await expect(
      gmPage.getByRole("application", { name: `Mapa da cena ${SCENE}, 4 tokens` }),
    ).toBeVisible();
    await expect(gmPage.getByRole("navigation", { name: "Meus tokens" })).toHaveCount(0);

    const playerPage = await (await browser.newContext()).newPage();
    await loginAs(playerPage, PLAYER);
    await openArena(playerPage);
    await setLiveScene(gm, null);
    await expect(playerPage.getByRole("heading", { name: "Nenhuma cena no ar" })).toBeVisible();
    await setLiveScene(gm, sceneId);
    await expect(playerPage.getByRole("heading", { level: 1, name: SCENE })).toBeVisible();
  });

  test("o Mestre seleciona todos e move o grupo pelo teclado", async ({ page }) => {
    await loginAs(page, GM);
    await openArena(page);
    const before = (await readArena(gm, sceneId)).tokens;
    const stage = page.getByRole("application", { name: /Mapa da cena/ });
    await stage.focus();
    await page.keyboard.press("Control+a");
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText("4 tokens movidos.")).toBeAttached();
    await expect
      .poll(async () => (await readArena(gm, sceneId)).tokens.map((token) => token.x).sort())
      .toEqual(before.map((token) => token.x + 10).sort());
  });

  test("o Mestre seleciona com a caixa e move o grupo", async ({ page }) => {
    await loginAs(page, GM);
    await openArena(page);
    const before = (await readArena(gm, sceneId)).tokens;
    const viewport = page.viewportSize() ?? { width: 1440, height: 900 };
    await page.mouse.move(ROLLS_PANEL + 8, 64);
    await page.mouse.down();
    await page.mouse.move(viewport.width / 2, viewport.height / 2, { steps: 5 });
    await page.mouse.move(viewport.width - SIDEBAR - 90, viewport.height - 8, { steps: 5 });
    await page.mouse.up();
    const stage = page.getByRole("application", { name: /Mapa da cena/ });
    await stage.focus();
    await page.keyboard.press("Shift+ArrowDown");
    await expect
      .poll(async () => (await readArena(gm, sceneId)).tokens.map((token) => token.y).sort())
      .toEqual(before.map((token) => token.y + 50).sort());
  });

  test("no celular a Arena pede para jogar no PC", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAs(page, PLAYER);
    await page.goto("/arena");
    await expect(page.getByRole("heading", { name: "Jogue no PC" })).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("a Arena não tem violações de acessibilidade", async ({ page }) => {
    await loginAs(page, PLAYER);
    await openArena(page);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "best-practice"])
      .analyze();
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });

  test("o Mestre muda o tamanho pela barra e oculta a seleção pelo menu do token", async ({
    page,
    browser,
  }) => {
    const playerPage = await (await browser.newContext()).newPage();
    await loginAs(playerPage, PLAYER);
    await openArena(playerPage);
    const playerMap = (count: number) =>
      playerPage.getByRole("application", { name: `Mapa da cena ${SCENE}, ${count} tokens` });
    await expect(playerMap(3)).toBeVisible();
    await loginAs(page, GM);
    await openArena(page);
    await page.getByRole("application", { name: /Mapa da cena/ }).focus();
    await page.keyboard.press("Control+a");
    const bar = page.getByRole("region", { name: "Tokens selecionados" });
    await expect(bar).toContainText("4 tokens selecionados");
    const size = bar.getByRole("textbox", { name: "tamanho dos tokens selecionados" });
    await size.fill("220");
    await size.blur();
    await expect
      .poll(async () => (await readArena(gm, sceneId)).tokens.map((token) => token.size))
      .toEqual([220, 220, 220, 220]);
    await (await openTokenMenu(page)).getByRole("menuitem", { name: "Ocultar" }).click();
    await expect
      .poll(async () => (await readArena(gm, sceneId)).tokens.every((token) => token.hidden))
      .toBe(true);
    await expect(playerMap(0)).toBeVisible();
    await (await openTokenMenu(page)).getByRole("menuitem", { name: "Mostrar" }).click();
    await expect
      .poll(async () => (await readArena(gm, sceneId)).tokens.some((token) => token.hidden))
      .toBe(false);
    await expect(playerMap(4)).toBeVisible();
    await playerPage.context().close();
  });

  test("o Mestre remove a seleção com Delete e confirmação", async ({ page }) => {
    await loginAs(page, GM);
    await openArena(page);
    await page.getByRole("application", { name: /Mapa da cena/ }).focus();
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Delete");
    const dialog = page.getByRole("dialog", { name: "Remover 4 tokens?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Remover" }).click();
    await expect.poll(async () => (await readArena(gm, sceneId)).tokens.length).toBe(0);
  });
});
