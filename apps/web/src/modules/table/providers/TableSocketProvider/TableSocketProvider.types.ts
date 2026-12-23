import type { ReactNode } from "react";

import type { SessionCheck } from "@/modules/table/services";

export interface TableSocketProviderProps {
  children: ReactNode;
}

export interface SessionResumerDeps {
  check: () => Promise<SessionCheck["status"]>;
  connect: () => void;
  expire: () => void;
}

export interface SessionResumer {
  /** The server dropped a working connection: check the session right away. */
  dropped: () => void;
  /** The server refused the handshake (Socket.IO gives up by itself): check after a growing delay. */
  refused: () => void;
  connected: () => void;
  dispose: () => void;
}
