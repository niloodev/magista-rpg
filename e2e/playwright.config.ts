import { defineConfig, devices } from "@playwright/test";

import { WEB_URL } from "./support/env";

const executablePath = process.env.E2E_CHROMIUM_PATH;

const WEBGL_ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

/** Specs that open the Arena. WebGL in software makes every page slow, so the others run without it. */
const WEBGL_SPECS = /(arena.*|errors|images-picker|journal|sheet-effects)\.spec\.ts$/;

const launchWith = (args: string[]) => ({
  launchOptions: { args, ...(executablePath ? { executablePath } : {}) },
});

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  globalSetup: "./global-setup.ts",
  use: {
    baseURL: WEB_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    { name: "telas", testIgnore: WEBGL_SPECS, use: launchWith(["--disable-gpu"]) },
    { name: "arena", testMatch: WEBGL_SPECS, use: launchWith(WEBGL_ARGS) },
  ],
  webServer: {
    command: "npm run dev",
    cwd: "..",
    url: WEB_URL,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
