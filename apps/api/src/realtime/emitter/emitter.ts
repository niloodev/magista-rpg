import type { RealtimeServer } from "../realtime.types";

let server: RealtimeServer | null = null;

/**
 * The Socket.IO server, or null before it starts (scripts and tests: nothing is sent).
 */
export function realtimeServer(): RealtimeServer | null {
  return server;
}

/**
 * Sets the server every broadcast uses.
 */
export function setRealtimeServer(next: RealtimeServer): void {
  server = next;
}
