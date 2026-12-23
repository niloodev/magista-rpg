import { expect, request } from "@playwright/test";

const MAILPIT_URL = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:8025";

interface MailSummary {
  ID: string;
  Subject: string;
}

/**
 * Messages the local Mailpit caught for one address, newest first (nothing is ever delivered for real).
 */
export async function mailsTo(address: string): Promise<MailSummary[]> {
  const api = await request.newContext({ baseURL: MAILPIT_URL });
  const response = await api.get("/api/v1/search", { params: { query: `to:"${address}"` } });
  if (!response.ok()) throw new Error("Mailpit fora do ar. Rode npm run db:up.");
  const { messages } = (await response.json()) as { messages: MailSummary[] };
  await api.dispose();
  return messages;
}

/**
 * Waits for an email with that subject and returns its text.
 */
export async function textFromMail(address: string, subject: string): Promise<string> {
  const find = async () => (await mailsTo(address)).find((mail) => mail.Subject === subject);
  await expect.poll(async () => Boolean(await find())).toBe(true);
  const api = await request.newContext({ baseURL: MAILPIT_URL });
  const { Text } = (await (await api.get(`/api/v1/message/${(await find())?.ID}`)).json()) as {
    Text: string;
  };
  await api.dispose();
  return Text;
}

/**
 * Waits for an email with that subject and returns the link inside it.
 */
export async function linkFromMail(address: string, subject: string): Promise<string> {
  const link = /https?:\/\/\S+#token=\S+/.exec(await textFromMail(address, subject))?.[0];
  if (!link) throw new Error(`E-mail "${subject}" sem link.`);
  return link;
}
