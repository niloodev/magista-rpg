import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import express from "express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  confirmationEmailRateLimit,
  forgotPasswordRateLimit,
  passwordChangeRateLimit,
} from "./rateLimit";
import { EMAIL_SEND_MAX_REQUESTS, PASSWORD_CHANGE_MAX_FAILURES } from "./rateLimit.constants";

let server: Server;

function post(path: string, body: object): Promise<number> {
  const { port } = server.address() as AddressInfo;
  return fetch(`http://127.0.0.1:${port}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then((response) => response.status);
}

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    const { accountId } = req.body as { accountId?: string };
    if (accountId) res.locals.auth = { accountId };
    next();
  });
  app.post("/email", passwordChangeRateLimit, confirmationEmailRateLimit, (req, res) => {
    res.sendStatus((req.body as { status: number }).status);
  });
  app.post("/resend", confirmationEmailRateLimit, (_req, res) => void res.sendStatus(200));
  app.post("/password", passwordChangeRateLimit, (_req, res) => void res.sendStatus(200));
  app.post("/forgot", forgotPasswordRateLimit, (_req, res) => void res.sendStatus(200));
  server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
});

afterAll(() => void server.close());

describe("email rate limits", () => {
  it("wrong passwords block new guesses but not resending the link", async () => {
    const accountId = "wrong-password";
    for (let index = 0; index < PASSWORD_CHANGE_MAX_FAILURES; index += 1)
      expect(await post("/email", { accountId, status: 403 })).toBe(403);
    expect(await post("/email", { accountId, status: 403 })).toBe(429);
    expect(await post("/resend", { accountId })).toBe(200);
  });

  it("sent links and refused emails spend the sending limit, not the password one", async () => {
    const accountId = "many-links";
    for (let index = 0; index < EMAIL_SEND_MAX_REQUESTS; index += 1)
      expect(await post("/email", { accountId, status: index % 2 ? 409 : 200 })).not.toBe(429);
    for (let index = 0; index <= PASSWORD_CHANGE_MAX_FAILURES; index += 1)
      expect(await post("/email", { accountId, status: 200 })).toBe(429);
    expect(await post("/password", { accountId })).toBe(200);
  });

  it("limits reset links per email, ignoring case and spaces", async () => {
    for (let index = 0; index < EMAIL_SEND_MAX_REQUESTS; index += 1)
      expect(await post("/forgot", { email: "lyra@mesa.com" })).toBe(200);
    expect(await post("/forgot", { email: " LYRA@mesa.com " })).toBe(429);
    expect(await post("/forgot", { email: "talis@mesa.com" })).toBe(200);
  });
});
