import {
  SESSION_RECHECK_DELAY_MS,
  SESSION_RECHECK_MAX_DELAY_MS,
} from "@/modules/table/table.constants";

import type { SessionResumer, SessionResumerDeps } from "./TableSocketProvider.types";

/**
 * Brings the table connection back after the server dropped or refused it: reconnects while the session is valid,
 * keeps trying (with a growing delay) while the API cannot tell, and only ends the session after two "expired"
 * answers in a row, since the renewed cookie of a password change may arrive after the drop.
 */
export function createSessionResumer({
  check,
  connect,
  expire,
}: SessionResumerDeps): SessionResumer {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let attempts = 0;
  let expiredBefore = false;
  let disposed = false;

  const schedule = () => {
    clearTimeout(timer);
    const delay = Math.min(SESSION_RECHECK_DELAY_MS * 2 ** attempts, SESSION_RECHECK_MAX_DELAY_MS);
    attempts += 1;
    timer = setTimeout(() => void run(), delay);
  };

  const run = async () => {
    const session = await check();
    if (disposed) return;
    if (session === "active") {
      expiredBefore = false;
      connect();
      return;
    }
    if (session === "expired" && expiredBefore) {
      expire();
      return;
    }
    expiredBefore = session === "expired";
    schedule();
  };

  return {
    dropped: () => void run(),
    refused: schedule,
    connected: () => {
      clearTimeout(timer);
      attempts = 0;
      expiredBefore = false;
    },
    dispose: () => {
      clearTimeout(timer);
      disposed = true;
    },
  };
}
