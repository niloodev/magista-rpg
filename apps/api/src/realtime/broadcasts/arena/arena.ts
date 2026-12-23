import {
  GM_ROOM,
  TABLE_ROOM,
  type IArenaWorldFogEvent,
  tokenForPlayers,
  type IWorldPoint,
} from "@magista/shared";

import {
  arenaController,
  type ArenaAudience,
  type IArenaEffectDelivery,
  type IArenaStatusDelivery,
  type IArenaTokenChange,
  type IArenaTokenRemoval,
  type IArenaChangeOutcome,
} from "@/core/controllers/arena";
import type { IArenaWorldChange } from "@/core/controllers/arenaWorld";

import { FOG_BROADCAST_MS } from "../../realtime.constants";
import {
  accountRoom,
  createLatestThrottle,
  effectEmits,
  groupTokenChanges,
  statusEmits,
  groupTokenRemovals,
} from "../../realtime.utils";
import { realtimeServer } from "../../emitter";
import { refreshTurnOrders } from "../turns";
import { broadcastSheetResources } from "../characters";

/** The room of an Arena audience. */
const arenaRoom = (audience: ArenaAudience) => (audience === "table" ? TABLE_ROOM : GM_ROOM);

/**
 * Sends the fog while the GM paints at most once per `FOG_BROADCAST_MS`, always ending with the newest one: each
 * event carries the whole mask, so the ones in between add nothing.
 */
export const broadcastFog = createLatestThrottle<IArenaWorldChange<IArenaWorldFogEvent>>(
  ({ value, audience }) => realtimeServer()?.to(arenaRoom(audience)).emit("arena:world-fog", value),
  FOG_BROADCAST_MS,
  (change, than) => change.value.fogVersion < than.value.fogVersion,
);

/**
 * Pushes a created or changed token to who may see it (players never get a name the GM hid). A token that left the players' view (hidden) is removed
 * from their tabs; GM sockets are also in the table room, so they are excluded from that removal.
 */
export function broadcastArenaToken({
  token,
  audience,
  previousAudience,
  status,
}: IArenaTokenChange): void {
  realtimeServer()?.to(GM_ROOM).emit("arena:token", token);
  if (audience === "table")
    realtimeServer()?.to(TABLE_ROOM).except(GM_ROOM).emit("arena:token", tokenForPlayers(token));
  if (audience === "gm" && previousAudience === "table") {
    realtimeServer()
      ?.to(TABLE_ROOM)
      .except(GM_ROOM)
      .emit("arena:token-removed", { id: token.id, sceneId: token.sceneId });
  }
  if (audience !== previousAudience) void refreshTurnOrders([token.sceneId]);
  if (status) broadcastArenaStatuses([status]);
}

/**
 * Delivers token statuses: the GM gets everything with the permissions, each visible token reaches only the
 * allowed rooms, and who lost the permission is told to drop it. Never sent to the whole table unless public.
 */
export function broadcastArenaStatuses(deliveries: IArenaStatusDelivery[]): void {
  const io = realtimeServer();
  if (!io || deliveries.length === 0) return;
  for (const { to, except, event } of statusEmits(deliveries)) {
    io.to(to).except(except).emit("arena:status", event);
  }
}

/**
 * Plays damage and healing animations for who sees each token (the amount applied, never the status).
 */
export function broadcastArenaEffects(effects: IArenaEffectDelivery[]): void {
  for (const { audience, event } of effectEmits(effects)) {
    realtimeServer()?.to(arenaRoom(audience)).emit("arena:effect", event);
  }
}

/**
 * Sends several token changes at once: one `arena:tokens` to the players (what they may see) and one to the GM
 * (everything), plus one `arena:tokens-removed` to the players for tokens that were hidden, instead of one event
 * per token. A single change keeps the single event.
 */
export function broadcastArenaTokens(changes: IArenaTokenChange[]): void {
  if (changes.length === 0) return;
  if (changes.length === 1 && changes[0]) {
    broadcastArenaToken(changes[0]);
    return;
  }
  const { players, gm, hiddenFromTable } = groupTokenChanges(changes);
  if (players.length > 0)
    realtimeServer()?.to(TABLE_ROOM).except(GM_ROOM).emit("arena:tokens", players);
  if (gm.length > 0) realtimeServer()?.to(GM_ROOM).emit("arena:tokens", gm);
  if (hiddenFromTable.length > 0)
    realtimeServer()?.to(TABLE_ROOM).except(GM_ROOM).emit("arena:tokens-removed", hiddenFromTable);
  const shown = changes.filter((change) => change.audience !== change.previousAudience);
  if (shown.length > 0) void refreshTurnOrders(shown.map((change) => change.token.sceneId));
  broadcastArenaStatuses(changes.flatMap((change) => change.status ?? []));
}

/**
 * Tells who could see several tokens that they were removed, in one event per room.
 */
export function broadcastArenaTokensRemoved(removals: IArenaTokenRemoval[]): void {
  if (removals.length === 0) return;
  if (removals.length === 1 && removals[0]) {
    broadcastArenaTokenRemoved(removals[0]);
    return;
  }
  const groups = groupTokenRemovals(removals);
  if (groups.table.length > 0)
    realtimeServer()?.to(TABLE_ROOM).emit("arena:tokens-removed", groups.table);
  if (groups.gm.length > 0) realtimeServer()?.to(GM_ROOM).emit("arena:tokens-removed", groups.gm);
  void refreshTurnOrders(removals.map((removal) => removal.event.sceneId));
}

/**
 * Tells who could see a token that it was removed.
 */
export function broadcastArenaTokenRemoved({ event, audience }: IArenaTokenRemoval): void {
  realtimeServer()?.to(arenaRoom(audience)).emit("arena:token-removed", event);
  void refreshTurnOrders([event.sceneId]);
}

/**
 * Asks who may see a scene to refetch it (the live scene reaches the table; others only the GM).
 */
export function broadcastArenaScene(
  sceneId: string | null,
  audience: ArenaAudience,
  libraryOnly = false,
): void {
  realtimeServer()?.to(arenaRoom(audience)).emit("arena:scene", { sceneId, libraryOnly });
}

/**
 * Asks tabs to refetch the Arena after a change outside it (access to a character or its deletion):
 * the given accounts and the GM, or the whole table when no account is given.
 */
export function broadcastArenaRefresh(accountIds?: string[]): void {
  const rooms = accountIds ? [GM_ROOM, ...accountIds.map(accountRoom)] : [TABLE_ROOM];
  realtimeServer()?.to(rooms).emit("arena:scene", { sceneId: null });
}

/**
 * Sends the tokens of a character again after its name, images or token settings changed, in every scene, each to
 * who sees it. If they cannot be read, the Arena tabs fetch everything again.
 */
export async function broadcastCharacterTokens(characterId: string): Promise<void> {
  const changes = await arenaController.characterTokenChanges(characterId);
  if (changes) broadcastArenaTokens(changes);
  else broadcastArenaRefresh();
}

/**
 * Moves the party token of the world map for who sees it.
 */
export function broadcastWorldParty({ value, audience }: IArenaWorldChange<IWorldPoint>): void {
  realtimeServer()?.to(arenaRoom(audience)).emit("arena:world-party", value);
}

/**
 * What a "Dano ou cura" changed: the animations, the status of the NPC tokens and the sheets.
 */
export function broadcastArenaChange({ effects, statuses, sheets }: IArenaChangeOutcome): void {
  broadcastArenaEffects(effects);
  if (statuses) broadcastArenaStatuses(statuses);
  else broadcastArenaRefresh();
  broadcastSheetResources(sheets);
}
