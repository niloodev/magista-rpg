import { expect, request, type APIRequestContext } from "@playwright/test";

import { apiAs } from "../support/api";
import { API_URL, GM, WEB_URL } from "../support/env";
import { linkFromMail, mailsTo } from "../support/mail";
import { loginAs } from "../support/session";
import { test } from "../support/test";

const RUN = Date.now().toString(36);

const ACCOUNT = { login: "e2e-senha", password: "senha-e2e-original" };

const NEW_PASSWORD = "senha-e2e-redefinida";

const EMAIL = `e2e-senha-${RUN}@magista.test`;

const INTRUDER_EMAIL = `e2e-invasor-${RUN}@magista.test`;

const CONFIRM_SUBJECT = "Confirme seu e-mail na Mesa Magista";

const RESET_SUBJECT = "Redefinir a senha da Mesa Magista";

const NEUTRAL_ANSWER =
  "Se este e-mail estiver confirmado em uma conta, o link chega em alguns minutos.";

async function signIn(password: string): Promise<APIRequestContext | null> {
  const api = await request.newContext({ baseURL: API_URL, extraHTTPHeaders: { Origin: WEB_URL } });
  const response = await api.post("/auth/login", { data: { login: ACCOUNT.login, password } });
  if (response.ok()) return api;
  await api.dispose();
  return null;
}

/**
 * Leaves the dedicated test account with its original password (creating it on the first run).
 */
async function resetAccount(): Promise<void> {
  const gm = await apiAs(GM);
  await gm.post("/accounts", { data: { ...ACCOUNT, email: "e2e-senha@magista.test" } });
  await gm.dispose();
  const changed = await signIn(NEW_PASSWORD);
  if (!changed) return;
  await changed.put("/auth/password", {
    data: { currentPassword: NEW_PASSWORD, newPassword: ACCOUNT.password },
  });
  await changed.dispose();
}

test.describe("recuperação de senha por e-mail", () => {
  test.beforeAll(resetAccount);
  test.afterAll(resetAccount);

  test("confirma o e-mail no Perfil, redefine a senha pelo link e derruba as sessões", async ({
    page,
    browser,
  }) => {
    await loginAs(page, ACCOUNT);
    await page.getByRole("button", { name: "Perfil" }).click();
    const form = page.getByRole("form", { name: "E-mail" });
    await form.getByLabel("Novo e-mail").fill(EMAIL);
    await form.getByLabel("Sua senha").fill("senha-errada-123");
    await form.getByRole("button", { name: "Salvar e-mail" }).click();
    await expect(form.getByRole("alert")).toHaveText("Senha atual incorreta.");
    await form.getByLabel("Sua senha").fill(ACCOUNT.password);
    await form.getByRole("button", { name: "Salvar e-mail" }).click();
    await expect(form).toContainText(EMAIL);
    await expect(form).toContainText("aguardando confirmação");

    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto(await linkFromMail(EMAIL, CONFIRM_SUBJECT));
    await visitor.getByRole("button", { name: "Confirmar e-mail" }).click();
    await expect(visitor.getByRole("heading", { name: "E-mail confirmado" })).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "Perfil" }).click();
    await expect(form.getByText("Confirmado", { exact: true })).toBeVisible();

    await visitor.goto("/login");
    await visitor.getByRole("link", { name: "Esqueci minha senha" }).click();
    await visitor.waitForURL("**/esqueci-senha");
    await visitor.getByLabel("E-mail").fill(EMAIL);
    await visitor.getByRole("button", { name: "Enviar link" }).click();
    await expect(visitor.getByText(NEUTRAL_ANSWER)).toBeVisible();

    const intruder = await signIn(ACCOUNT.password);
    const asked = await intruder?.put("/auth/email", {
      data: { currentPassword: ACCOUNT.password, email: INTRUDER_EMAIL },
    });
    expect(asked?.ok()).toBe(true);
    const intruderLink = await linkFromMail(INTRUDER_EMAIL, CONFIRM_SUBJECT);

    const link = await linkFromMail(EMAIL, RESET_SUBJECT);
    await visitor.goto(link);
    await visitor.getByLabel("Nova senha", { exact: true }).fill(NEW_PASSWORD);
    expect(visitor.url()).not.toContain("token");
    await visitor.getByLabel("Confirmar nova senha").fill("outra-senha-123");
    await visitor.getByRole("button", { name: "Salvar senha" }).click();
    await expect(visitor.getByText("A confirmação não bate com a nova senha.")).toBeVisible();
    await visitor.getByLabel("Confirmar nova senha").fill(NEW_PASSWORD);
    await visitor.getByRole("button", { name: "Salvar senha" }).click();
    await expect(visitor.getByRole("heading", { name: "Senha redefinida" })).toBeVisible();

    await page.goto("/mesa");
    await page.waitForURL("**/login");
    expect(await signIn(ACCOUNT.password)).toBeNull();
    await visitor.getByRole("link", { name: "Ir para o login" }).click();
    await loginAs(visitor, { ...ACCOUNT, password: NEW_PASSWORD });

    await visitor.goto(intruderLink);
    await visitor.getByRole("button", { name: "Confirmar e-mail" }).click();
    await expect(visitor.getByText("Este link não vale mais. Peça um novo.")).toBeVisible();

    const reused = await (await browser.newContext()).newPage();
    await reused.goto(link);
    await reused.getByLabel("Nova senha", { exact: true }).fill("terceira-senha-1");
    await reused.getByLabel("Confirmar nova senha").fill("terceira-senha-1");
    await reused.getByRole("button", { name: "Salvar senha" }).click();
    await expect(reused.getByText("Este link não vale mais. Peça um novo.")).toBeVisible();
  });

  test("e-mail desconhecido recebe a mesma resposta e nenhuma mensagem", async ({ page }) => {
    const unknown = `e2e-ninguem-${RUN}@magista.test`;
    await page.goto("/esqueci-senha");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("E-mail").fill("sem-arroba");
    await page.getByRole("button", { name: "Enviar link" }).click();
    await expect(page.getByText("Informe um e-mail válido.")).toBeVisible();
    await page.getByLabel("E-mail").fill(unknown);
    await page.getByRole("button", { name: "Enviar link" }).click();
    await expect(page.getByText(NEUTRAL_ANSWER)).toBeVisible();
    await page.waitForTimeout(1000);
    expect(await mailsTo(unknown)).toEqual([]);
  });

  test("link sem token avisa e oferece pedir outro", async ({ page }) => {
    await page.goto("/redefinir-senha");
    await expect(page.getByRole("heading", { name: "Link inválido" })).toBeVisible();
    await page.getByRole("link", { name: "Pedir novo link" }).click();
    await page.waitForURL("**/esqueci-senha");
  });
});
