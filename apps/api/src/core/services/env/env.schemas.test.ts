import { describe, expect, it } from "vitest";

import { envSchema } from "./env.schemas";

const base = { DATABASE_URL: "postgresql://test", JWT_SECRET: "x".repeat(40) };

const production = {
  ...base,
  NODE_ENV: "production",
  COOKIE_SECURE: "true",
  S3_SECRET_KEY: "segredo-de-producao",
};

describe("env mail settings", () => {
  it("treats empty values as not configured", () => {
    const env = envSchema.parse({
      ...production,
      SMTP_HOST: "",
      SMTP_PORT: "",
      SMTP_SECURE: "",
      SMTP_USER: "",
      SMTP_PASSWORD: "",
      MAIL_FROM: "",
    });
    expect(env.SMTP_HOST).toBeUndefined();
    expect(env.SMTP_SECURE).toBe(false);
  });

  it("requires the sender in production and the user together with the password", () => {
    const smtp = { SMTP_HOST: "smtp.mesa.com" };
    expect(envSchema.safeParse({ ...production, ...smtp }).success).toBe(false);
    expect(envSchema.safeParse({ ...production, ...smtp, MAIL_FROM: "m@mesa.com" }).success).toBe(
      true,
    );
    expect(envSchema.safeParse({ ...base, SMTP_USER: "mesa" }).success).toBe(false);
  });
});
