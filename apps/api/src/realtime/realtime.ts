import type { Server as HttpServer } from "node:http";

import { GM_ROOM } from "@magista/shared";
import { Server } from "socket.io";

import { showcaseController } from "@/core/controllers/showcase";
import { getEnv } from "@/core/services/env";

import {
  broadcastArenaChange,
  broadcastArenaTokens,
  broadcastFog,
  broadcastJournalReveal,
  broadcastMarkedProposal,
  broadcastMarkedResolved,
  broadcastMarkedShare,
  broadcastRollResult,
  broadcastShowcase,
  broadcastTurnOrder,
  broadcastWorldParty,
  closeShowcase,
  historyFor,
  joinCharacterRooms,
  markedController,
  publishToTable,
  sendCurrentShare,
  startTurnRolls,
} from "./broadcasts";
import { setRealtimeServer } from "./emitter";
import {
  registerArenaHandlers,
  registerArenaTurnHandlers,
  registerArenaWorldHandlers,
  registerJournalHandlers,
  registerMarkedHandlers,
  registerPresenceHandlers,
  registerRollHandlers,
  registerShowcaseHandlers,
} from "./handlers";
import { authenticateSocket } from "./realtime.auth";
import type { RealtimeServer } from "./realtime.types";
import { accountRoom } from "./realtime.utils";

/**
 * Attaches the Socket.IO server to the HTTP server and registers every handler.
 */
export function createRealtime(httpServer: HttpServer): RealtimeServer {
  const server: RealtimeServer = new Server(httpServer, {
    cors: { origin: getEnv().WEB_ORIGIN, credentials: true },
    transports: ["websocket"],
    allowRequest: (req, callback) => callback(null, req.headers.origin === getEnv().WEB_ORIGIN),
  });
  server.use((socket, next) => {
    void authenticateSocket(socket, next);
  });
  server.on("connection", (socket) => {
    const { member } = socket.data;
    void socket.join(accountRoom(member.accountId));
    if (member.role === "GM") void socket.join(GM_ROOM);
    else void joinCharacterRooms(socket);
    socket.emit("roll:history", historyFor(member.accountId, member.role === "GM"));
    if (member.role === "GM") socket.emit("showcase:active", showcaseController.current(member));
    void sendCurrentShare(socket);
    registerPresenceHandlers(server, socket);
    registerRollHandlers(socket, { onRolled: broadcastRollResult, onPinged: publishToTable });
    registerMarkedHandlers(socket, {
      controller: markedController,
      onProposal: broadcastMarkedProposal,
      onResolved: broadcastMarkedResolved,
      onShare: broadcastMarkedShare,
    });
    registerArenaHandlers(socket, {
      onMoved: broadcastArenaTokens,
      onChanged: broadcastArenaChange,
    });
    registerArenaTurnHandlers(socket, {
      onTurns: broadcastTurnOrder,
      onRolling: startTurnRolls,
    });
    registerShowcaseHandlers(socket, { onShown: broadcastShowcase, onStopped: closeShowcase });
    registerJournalHandlers(socket, { onRevealed: broadcastJournalReveal });
    registerArenaWorldHandlers(socket, {
      onPartyMoved: broadcastWorldParty,
      onFogChanged: broadcastFog,
    });
  });
  setRealtimeServer(server);
  return server;
}
