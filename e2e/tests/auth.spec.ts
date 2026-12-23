import { expect, test } from "@playwright/test";

import { apiAs } from "../support/api";
import {
  controlConnection,
  RECONNECT_TEST_TIMEOUT_MS,
  RECONNECT_TIMEOUT_MS,
} from "../support/connection";
import { GM, PLAYER } from "../support/env";
import { holdApi } from "../support/hold";
import { loginAs } from "../support/session";

const HINTS_COOKIE = "magista-hints";

test.describe("autenticação", () => {
  test("visitante sem sessão é mandado para o login", async ({ page }) => {
    await page.goto("/mesa");
    await page.waitForURL("**/login");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Magista/);
  });

  test("valida campos vazios e credenciais erradas", async ({ page }) => {
    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    await page.click("button[type=submit]");
    await expect(page.getByText("Preencha todos os campos.")).toBeVisible();
    await page.fill("#login-character", GM.login);
    await page.fill("#login-password", "senha-errada");
    await page.click("button[type=submit]");
    await expect(page.getByText("Conta ou senha inválidos.")).toBeVisible();
  });

  test("mostra e oculta a senha", async ({ page }) => {
    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Mostrar senha" }).click();
    await expect(page.locator("#login-password")).toHaveAttribute("type", "text");
  });

  test("entra, sai e a sessão antiga deixa de valer", async ({ page }) => {
    await loginAs(page, GM);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(GM.login);
    await page.getByRole("button", { name: "Sair" }).click();
    await page.waitForURL("**/login");
    await page.goto("/mesa");
    await page.waitForURL("**/login");
  });

  test("servidor fora do ar não desloga: oferece tentar de novo e volta para a mesa", async ({
    page,
  }) => {
    await loginAs(page, PLAYER);
    await page.route("**/auth/me", (route) =>
      route.fulfill({
        status: 503,
        headers: {
          "access-control-allow-origin": new URL(page.url()).origin,
          "access-control-allow-credentials": "true",
        },
        json: { error: "Banco fora do ar." },
      }),
    );
    await page.reload();
    await expect(page.getByRole("alert").getByRole("heading")).toHaveText(
      "Não foi possível falar com o servidor",
    );
    await expect(page).toHaveURL(/\/mesa$/);
    await page.unroute("**/auth/me");
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(PLAYER.login);
  });

  test("se o servidor não encerra a sessão, a pessoa é avisada e continua na mesa", async ({
    page,
  }) => {
    await loginAs(page, PLAYER);
    await page.route("**/auth/logout", (route) => route.abort());
    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page.getByText(/Não foi possível sair agora/)).toBeVisible();
    await expect(page).toHaveURL(/\/mesa$/);
    await page.unroute("**/auth/logout");
    await page.getByRole("button", { name: "Sair" }).click();
    await page.waitForURL("**/login");
  });

  test("quem entra depois na mesma aba não vê as fichas da conta anterior", async ({ page }) => {
    await loginAs(page, GM);
    await expect(page.locator("a[href^='/ficha/']").first()).toBeVisible();
    await page.getByRole("button", { name: "Sair" }).click();
    await page.waitForURL("**/login");
    const release = await holdApi(page, /^\/(characters|library)/);
    await page.fill("#login-character", PLAYER.login);
    await page.fill("#login-password", PLAYER.password);
    await page.click("button[type=submit]");
    await page.waitForURL("**/mesa");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(PLAYER.login);
    await expect(page.locator("a[href^='/ficha/']")).toHaveCount(0);
    await release();
    await expect(page.locator("a[href^='/ficha/']").first()).toBeVisible();
  });

  test("se outra conta entrou por outra aba, a aba que reconecta recomeça como ela", async ({
    page,
    context,
  }) => {
    test.setTimeout(RECONNECT_TEST_TIMEOUT_MS);
    const connection = await controlConnection(page);
    await loginAs(page, PLAYER);
    await expect(page.getByText("Conectado", { exact: true })).toBeVisible();
    await connection.drop();
    await context.clearCookies();
    await loginAs(await context.newPage(), GM);
    await connection.restore();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(GM.login, {
      timeout: RECONNECT_TIMEOUT_MS,
    });
    await expect(page.getByText("Conectado", { exact: true })).toBeVisible();
  });

  test("só um login com a senha certa marca o navegador como conhecido", async () => {
    const api = await apiAs(PLAYER);
    const deviceOf = async () =>
      (await api.storageState()).cookies.find((cookie) => cookie.name === "magista_device");
    const device = await deviceOf();
    expect(device?.httpOnly).toBe(true);
    const { cookies } = await api.storageState();
    const session = cookies.find((cookie) => cookie.name === "magista_session");
    const me = await api.get("/auth/me", {
      headers: { Cookie: `magista_session=${session?.value}` },
    });
    expect(me.ok()).toBe(true);
    expect((await deviceOf())?.value).toBe(device?.value);
    await api.dispose();
  });

  test("acesso rápido de teste entra como Mestre ou personagem (quando ligado)", async ({
    page,
  }) => {
    await page.goto("/login");
    const gmButton = page.getByRole("button", { name: "Entrar como Mestre" });
    test.skip(
      (await gmButton.count()) === 0,
      "NEXT_PUBLIC_DEV_QUICK_LOGIN desligado neste ambiente",
    );
    await gmButton.click();
    await page.waitForURL("**/mesa");
    await expect(page.locator("a[href^='/ficha/']").first()).toBeVisible();
    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByRole("button", { name: "Entrar como Jogador" }).click();
    await page.waitForURL(/\/(mesa|ficha)/);
    await expect(page.getByText(PLAYER.login).first()).toBeVisible();
  });

  test("sair apaga as dicas do aparelho, para a próxima conta não ver o formato da anterior", async ({
    page,
    context,
  }) => {
    const hints = async () =>
      (await context.cookies()).find((cookie) => cookie.name === HINTS_COOKIE)?.value ?? null;
    await loginAs(page, GM);
    await expect(page.getByText("Conectado", { exact: true })).toBeVisible();
    await expect.poll(hints).not.toBeNull();
    const stored = JSON.parse(Buffer.from((await hints()) ?? "", "base64url").toString());
    expect(JSON.stringify(stored)).not.toMatch(new RegExp(GM.login, "i"));
    await page.getByRole("button", { name: "Sair" }).click();
    await page.waitForURL("**/login");
    await expect.poll(hints).toBeNull();
  });
});
