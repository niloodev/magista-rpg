import type { Page } from "@playwright/test";

/** A WebSocket refused by `routeWebSocket` only fails after the client's own 20s timeout, before the next attempt. */
export const RECONNECT_TIMEOUT_MS = 45_000;

export const RECONNECT_TEST_TIMEOUT_MS = 120_000;

const SHEET_REQUESTS = /\/characters\/[^/]+(\/sheet)?$/;

/**
 * Lets a test cut the table connection and the sheet requests of a page and bring them back. Call it before the page
 * opens the table.
 */
export async function controlConnection(page: Page) {
  let blocked = false;
  const open: { close: () => Promise<void> }[] = [];
  await page.routeWebSocket(/socket\.io/, (ws) => {
    if (blocked) return void ws.close();
    ws.connectToServer();
    open.push(ws);
  });
  return {
    drop: async () => {
      blocked = true;
      await page.route(SHEET_REQUESTS, (route) => route.abort());
      for (const ws of open.splice(0)) await ws.close();
    },
    restore: async () => {
      await page.unroute(SHEET_REQUESTS);
      blocked = false;
    },
  };
}
