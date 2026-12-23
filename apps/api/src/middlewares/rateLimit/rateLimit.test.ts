import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import cookieParser from "cookie-parser";
import express from "express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { signDeviceToken, signSessionToken } from "@/core/services/auth";

import {
  apiRateLimit,
  confirmationEmailRateLimit,
  forgotPasswordRateLimit,
  loginIpRateLimit,
  loginRateLimit,
  passwordChangeRateLimit,
} from "./rateLimit";
import {
  API_MAX_REQUESTS,
  EMAIL_SEND_MAX_REQUESTS,
  LOGIN_MAX_FAILURES,
  LOGIN_MAX_FAILURES_PER_IP,
  PASSWORD_CHANGE_MAX_FAILURES,
} from "./rateLimit.constants";

let server: Server;

function post(path: string, body: object, cookie = ""): Promise<number> {
  const { port } = server.address() as AddressInfo;
  return fetch(`http://127.0.0.1:${port}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(body),
  }).then((response) => response.status);
}

beforeAll(async () => {
  process.env.DATABASE_URL = "postgresql://test";
  process.env.JWT_SECRET = "x".repeat(40);
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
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
  app.post("/login", loginIpRateLimit, loginRateLimit, (_req, res) => void res.sendStatus(401));
  app.post("/api", apiRateLimit, (_req, res) => void res.sendStatus(200));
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
    expect(await post("/forgot", { email: `${" ".repeat(300)}lyra@mesa.com` })).toBe(429);
    expect(await post("/forgot", { email: "talis@mesa.com" })).toBe(200);
  });
});

describe("limits behind a shared IP", () => {
  const device = (id: string, login: string) => `magista_device=${signDeviceToken({ id, login })}`;

  it("a stranger failing logins blocks new browsers, not the ones that already signed in", async () => {
    for (let index = 0; index < LOGIN_MAX_FAILURES_PER_IP; index += 1)
      await post("/login", { login: `estranho-${index}` });
    expect(await post("/login", { login: "lyra" })).toBe(429);
    expect(await post("/login", { login: " Lyra " }, device("d1", "lyra"))).toBe(401);
  });

  it("a known browser only skips the shared limit for its own login, and still has a limit", async () => {
    expect(await post("/login", { login: "mestre" }, device("d2", "lyra"))).toBe(429);
    for (let index = 0; index < LOGIN_MAX_FAILURES; index += 1)
      expect(await post("/login", { login: "lyra" }, device("d2", "lyra"))).toBe(401);
    expect(await post("/login", { login: "lyra" }, device("d2", "lyra"))).toBe(429);
  });

  it("counts API requests per account, so a flood from the same IP does not reach players", async () => {
    const statuses = await Promise.all(
      Array.from({ length: API_MAX_REQUESTS + 1 }, () => post("/api", {})),
    );
    expect(statuses.filter((status) => status === 429)).toHaveLength(1);
    const session = `magista_session=${signSessionToken({ sub: "acc", ver: 0 })}`;
    expect(await post("/api", {}, session)).toBe(200);
    expect(await post("/api", {}, "magista_session=forjado")).toBe(429);
    const flood = Array.from({ length: API_MAX_REQUESTS }, () => post("/api", {}, session));
    await Promise.all(flood);
    expect(await post("/api", {}, session)).toBe(429);
    const renewed = `magista_session=${signSessionToken({ sub: "acc", ver: 1 })}`;
    expect(await post("/api", {}, renewed)).toBe(200);
    expect(await post("/api", {}, device("d3", "lyra"))).toBe(200);
  });
});
