import { setTimeout as setTimeoutAsync } from "node:timers/promises";
import type { Server as HttpServer } from "node:http";

import {
  GM_ROOM,
  isErrorResult,
  ROLL_HISTORY_LIMIT,
  ROLL_REVEAL_DELAY_MS,
  TABLE_ROOM,
  type ICharacter,
  type ICharacterFeaturesEvent,
  type ICharacterImages,
  type IArenaTurnEntry,
  type IArenaWorldFogEvent,
  type IMarkedShare,
  type IRollResult,
  tokenForPlayers,
} from "@magista/shared";
import { Server } from "socket.io";

import {
  arenaController,
  type ArenaAudience,
  type IArenaEffectDelivery,
  type IArenaStatusDelivery,
  type IArenaTokenChange,
  type IArenaTokenRemoval,
  type IChangedSheet,
} from "@/core/controllers/arena";
import {
  arenaTurnController,
  type IArenaTurnDelivery,
  type IArenaTurnPendingDelivery,
  type IArenaTurnRolls,
} from "@/core/controllers/arenaTurn";
import type { IArenaWorldChange } from "@/core/controllers/arenaWorld";
import { characterController } from "@/core/controllers/character";
import {
  buildMarkedController,
  type IMarkedAudience,
  type IMarkedProposalPayload,
  type IMarkedResolutionPayload,
} from "@/core/controllers/marked";
import type { IJournalChange, IJournalReveal } from "@/core/controllers/journal";
import {
  showcaseController,
  type IShowcaseDelivery,
  type IShowcaseShown,
} from "@/core/controllers/showcase";
import { getEnv } from "@/core/services/env";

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
import { ACCESS_RETRY_DELAYS_MS, FOG_BROADCAST_MS } from "./realtime.constants";
import type { RealtimeServer, RealtimeSocket } from "./realtime.types";
import {
  accountRoom,
  characterRoom,
  createLatestThrottle,
  effectEmits,
  groupTokenChanges,
  statusEmits,
  groupTokenRemovals,
  pendingOf,
  restrictJournalHistory,
} from "./realtime.utils";

let io: RealtimeServer | null = null;

/** Recent feed entries; `accountIds` limits who sees one (null: the whole table). */
let recentRolls: { entry: IRollResult; accountIds: string[] | null }[] = [];

/**
 * Someone can answer for the character right now: a player with access (in its room) or the GM.
 */
async function isCharacterAttended(characterId: string): Promise<boolean> {
  if (!io) return false;
  const sockets = await io.in([characterRoom(characterId), GM_ROOM]).fetchSockets();
  return sockets.length > 0;
}

const markedController = buildMarkedController(isCharacterAttended);

function markedRooms({ characterIds }: IMarkedAudience): string[] {
  return [...new Set(characterIds)].map(characterRoom).concat(GM_ROOM);
}

function broadcastMarkedProposal({ proposal, characterIds }: IMarkedProposalPayload): void {
  io?.to(markedRooms({ characterIds })).emit("marked:proposal", proposal);
}

function broadcastMarkedResolved({ resolution, characterIds }: IMarkedResolutionPayload): void {
  io?.to(markedRooms({ characterIds })).emit("marked:resolved", resolution);
}

function broadcastMarkedShare(share: IMarkedShare | null, audience: IMarkedAudience): void {
  io?.to(markedRooms(audience)).emit("marked:share", share);
}

/**
 * Sends the active Marca share and the pending proposal to a socket that just connected (only what it may see),
 * so a tab that reconnects mid-proposal is not left with a stale one.
 */
async function sendCurrentShare(socket: RealtimeSocket): Promise<void> {
  const { accountId, role } = socket.data.member;
  const result = await markedController.current({ accountId, role });
  if (!isErrorResult(result)) socket.emit("marked:share", result.payload);
  const proposal = await markedController.pendingFor({ accountId, role });
  if (proposal) socket.emit("marked:proposal", proposal);
}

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
      onChanged: ({ effects, statuses, sheets }) => {
        broadcastArenaEffects(effects);
        if (statuses) broadcastArenaStatuses(statuses);
        else broadcastArenaRefresh();
        for (const sheet of sheets) emitCharacterResources(sheet);
        void broadcastCharacterStatuses(sheets.map(({ character }) => character));
      },
    });
    registerArenaTurnHandlers(socket, {
      onTurns: broadcastTurnOrder,
      onRolling: startTurnRolls,
    });
    registerShowcaseHandlers(socket, { onShown: broadcastShowcase, onStopped: closeShowcase });
    registerJournalHandlers(socket, { onRevealed: broadcastJournalReveal });
    registerArenaWorldHandlers(socket, {
      onPartyMoved: ({ value, audience }) => {
        io?.to(arenaRoom(audience)).emit("arena:world-party", value);
      },
      onFogChanged: broadcastFog,
    });
  });
  io = server;
  return server;
}

/**
 * Puts a player's socket in the room of every character the GM granted to their account. Access is
 * read again after joining, so a grant revoked in between does not leave the socket in that room.
 * When it cannot be read (database failing), it tries again a few times and then closes the connection: the client
 * reconnects by itself, instead of staying online without the updates of its sheets.
 */
async function joinCharacterRooms(socket: RealtimeSocket): Promise<void> {
  const { accountId, role } = socket.data.member;
  for (const delay of [0, ...ACCESS_RETRY_DELAYS_MS]) {
    if (delay > 0) await setTimeoutAsync(delay);
    if (!socket.connected) return;
    const first = await characterController.listAccessibleIds({ accountId, role });
    if (isErrorResult(first)) continue;
    await socket.join(first.payload.map(characterRoom));
    const current = await characterController.listAccessibleIds({ accountId, role });
    const allowed = isErrorResult(current) ? [] : current.payload;
    for (const id of first.payload.filter((characterId) => !allowed.includes(characterId)))
      await socket.leave(characterRoom(id));
    if (isErrorResult(current)) continue;
    if (delay > 0) await resendCharacters(socket, allowed);
    return;
  }
  socket.conn.close();
}

/**
 * Sends the current sheets to a socket that entered their rooms late, for what changed before it was there.
 */
async function resendCharacters(socket: RealtimeSocket, characterIds: string[]): Promise<void> {
  for (const id of characterIds) {
    if (!socket.connected) return;
    const result = await characterController.getCharacter(socket.data.member, id);
    if (!isErrorResult(result))
      socket.emit("character:updated", { character: result.payload, origin: null });
  }
}

/**
 * Follows an access change on live sockets: accounts that lost the character leave its room, new ones join.
 */
export function syncCharacterAccess(
  characterId: string,
  previousAccountIds: string[],
  accountIds: string[],
): void {
  const room = characterRoom(characterId);
  const removed = previousAccountIds.filter((id) => !accountIds.includes(id));
  const added = accountIds.filter((id) => !previousAccountIds.includes(id));
  if (removed.length > 0) io?.in(removed.map(accountRoom)).socketsLeave(room);
  if (added.length > 0) io?.in(added.map(accountRoom)).socketsJoin(room);
}

/**
 * Tells the GM (and the given player accounts) that the character library changed, so they refetch it.
 */
export function broadcastLibraryChanged(accountIds: string[] = []): void {
  io?.to([GM_ROOM, ...accountIds.map(accountRoom)]).emit("library:changed");
}

/**
 * Feed history a socket may see: everything for the GM, and for a player the entries of the whole table plus
 * those shown to their account.
 */
function historyFor(accountId: string, isGm: boolean): IRollResult[] {
  return recentRolls
    .filter(({ accountIds }) => isGm || !accountIds || accountIds.includes(accountId))
    .map(({ entry }) => entry);
}

/**
 * Rooms of a showcase audience: the whole table, or the GM plus the chosen accounts.
 */
function showcaseRooms(accountIds: string[] | null): string[] {
  return accountIds ? [GM_ROOM, ...accountIds.map(accountRoom)] : [TABLE_ROOM];
}

/**
 * Opens a showcase for its audience (closing the one it replaced), tells the GM tabs and adds its feed card.
 */
function broadcastShowcase({ showcase, accountIds, card, replaced }: IShowcaseShown): void {
  if (replaced)
    io?.to(showcaseRooms(replaced.accountIds)).emit("showcase:close", { id: replaced.showcase.id });
  io?.to(showcaseRooms(accountIds)).emit("showcase:open", showcase);
  io?.to(GM_ROOM).emit("showcase:active", showcase);
  publishToTable(card, accountIds);
}

/**
 * Closes a showcase for everyone who saw it.
 */
function closeShowcase({ showcase, accountIds }: IShowcaseDelivery): void {
  io?.to(showcaseRooms(accountIds)).emit("showcase:close", { id: showcase.id });
  io?.to(GM_ROOM).emit("showcase:active", null);
}

/**
 * Tells the accounts that see a changed journal document (and the GM tabs) to fetch the journal again.
 */
export function broadcastJournalChanged({
  all,
  accountIds,
  documentIds,
  tree,
}: IJournalChange): void {
  io?.to(all ? [TABLE_ROOM] : [GM_ROOM, ...accountIds.map(accountRoom)]).emit("journal:changed", {
    documentIds,
    tree,
  });
}

/**
 * Keeps the feed history in step with a document's access: its reveal cards stay only for accounts that still see
 * it (`all`: every player), and disappear when it is deleted (`null`), so a reload never shows the title again.
 */
export function restrictJournalCards(
  documentId: string,
  access: { all: boolean; accountIds: string[] } | null,
): void {
  recentRolls = restrictJournalHistory(recentRolls, documentId, access);
}

/**
 * Opens a revealed document for its audience (never the GM tab that revealed it), tells who gained access and
 * adds its feed card.
 */
function broadcastJournalReveal({ revealed, accountIds, card, change }: IJournalReveal): void {
  const rooms = accountIds ? accountIds.map(accountRoom) : [TABLE_ROOM];
  io?.to(rooms).except(GM_ROOM).emit("journal:open", revealed);
  broadcastJournalChanged(change);
  publishToTable(card, accountIds);
}

/**
 * Tells the GM tabs that the image library changed (they fetch it again).
 */
export function broadcastImagesChanged(): void {
  io?.to(GM_ROOM).emit("images:changed");
}

/**
 * Drops every live socket that belongs to the account.
 */
export function disconnectAccount(accountId: string): void {
  io?.in(accountRoom(accountId)).disconnectSockets(true);
}

/**
 * Pushes a saved sheet to the tabs of every account with access to it and to the GM.
 */
export function broadcastCharacterUpdate(character: ICharacter, origin: string | null): void {
  emitCharacterUpdated(character, origin);
  void broadcastCharacterStatuses([character]);
}

function emitCharacterUpdated(character: ICharacter, origin: string | null): void {
  io?.to([characterRoom(character.id), GM_ROOM]).emit("character:updated", { character, origin });
}

function emitCharacterResources({ character, previousUpdatedAt }: IChangedSheet): void {
  const { id, sheet, updatedAt } = character;
  io?.to([characterRoom(id), GM_ROOM]).emit("character:resources", {
    id,
    resources: sheet.resources,
    previousUpdatedAt,
    updatedAt,
  });
}

const sentCharacterResources = new Map<string, string>();

/**
 * Drops what was remembered about a deleted character (the last resources sent to the Arena).
 */
export function forgetCharacterStatus(characterId: string): void {
  sentCharacterResources.delete(characterId);
}

/**
 * Sends the new health and sanity of saved characters to the accounts that see them only through a token
 * permission on the live scene (the GM and the accounts with access already got `character:updated`), with one
 * query for all of them. Saves that do not change the resources send nothing; after a failed lookup the
 * next save sends them again, even without a new change.
 */
async function broadcastCharacterStatuses(characters: ICharacter[]): Promise<void> {
  const keyOf = (character: ICharacter) => JSON.stringify(character.sheet.resources);
  const changed = characters.filter((character) => {
    const key = keyOf(character);
    if (sentCharacterResources.get(character.id) === key) return false;
    sentCharacterResources.set(character.id, key);
    return true;
  });
  if (changed.length === 0) return;
  const deliveries = await arenaController.characterStatusDeliveries(
    changed.map((character) => character.id),
  );
  if (!deliveries) {
    for (const character of changed) {
      if (sentCharacterResources.get(character.id) === keyOf(character))
        sentCharacterResources.delete(character.id);
    }
    return;
  }
  for (const delivery of deliveries) {
    const rooms = delivery.public ? [TABLE_ROOM] : delivery.accountIds.map(accountRoom);
    io?.to(rooms)
      .except([GM_ROOM, characterRoom(delivery.characterId)])
      .emit("arena:character-status", {
        characterId: delivery.characterId,
        status: delivery.status,
      });
  }
}

/**
 * Pushes new image URLs of a character to the GM and to every account with access to it.
 */
export function broadcastCharacterImages(images: ICharacterImages): void {
  io?.to([characterRoom(images.id), GM_ROOM]).emit("character:images", images);
}

/**
 * Announces a roll to the whole table at once (who rolls what, without the dice) and shares the result once the
 * roller's animation has revealed it, keeping it in the recent history sent to every socket that connects
 * (in memory; persisted history comes with the chat).
 */
export function broadcastRollResult(roll: IRollResult): void {
  io?.to(TABLE_ROOM).emit("roll:pending", pendingOf(roll, ROLL_REVEAL_DELAY_MS));
  setTimeout(() => publishToTable(roll), ROLL_REVEAL_DELAY_MS);
  if (roll.kind === "initiative" && !roll.tokenId && roll.characterId)
    void announceInitiative(roll.characterId);
}

/**
 * A sheet initiative is in the air: the turn order lines of its tokens on the live scene start spinning.
 */
async function announceInitiative(characterId: string): Promise<void> {
  try {
    const pending = await arenaTurnController.initiativePending(characterId);
    if (pending) emitTurnPending(pending);
  } catch (error) {
    console.error("announceInitiative failed:", error);
  }
}

function emitTurnPending({ sceneId, gm, table }: IArenaTurnPendingDelivery): void {
  const revealInMs = ROLL_REVEAL_DELAY_MS;
  io?.to(GM_ROOM).emit("arena:turn-pending", { sceneId, tokenIds: gm, revealInMs });
  if (table && table.length > 0) {
    io?.to(TABLE_ROOM)
      .except(GM_ROOM)
      .emit("arena:turn-pending", { sceneId, tokenIds: table, revealInMs });
  }
}

/**
 * Initiatives rolled from the token menu: their lines spin at once, the open character rolls go through the
 * feed (and reach the order on reveal), and the secret values reach the order when the dice would reveal.
 */
function startTurnRolls(rolls: IArenaTurnRolls, results: IRollResult[]): void {
  emitTurnPending(rolls.pending);
  for (const roll of results) broadcastRollResult(roll);
  const open = results.flatMap((roll) => {
    const total = roll.rows[0]?.outcome.total;
    return roll.tokenId && total !== undefined
      ? [{ tokenId: roll.tokenId, initiative: total }]
      : [];
  });
  const entries = [...rolls.secret, ...open];
  if (entries.length === 0) return;
  setTimeout(() => void revealMenuInitiatives(rolls.sceneId, entries), ROLL_REVEAL_DELAY_MS);
}

/** Writes every initiative rolled from one token menu command at once (one transaction, one broadcast). */
async function revealMenuInitiatives(sceneId: string, entries: IArenaTurnEntry[]): Promise<void> {
  try {
    const delivery = await arenaTurnController.recordRolled(sceneId, entries);
    if (delivery) broadcastTurnOrder(delivery);
  } catch (error) {
    console.error("revealMenuInitiatives failed:", error);
  }
}

/**
 * Adds an entry to the recent history and shows it to the whole table right away (pings have no animation).
 */
export function publishToTable(entry: IRollResult, accountIds: string[] | null = null): void {
  recentRolls = [{ entry, accountIds }, ...recentRolls].slice(0, ROLL_HISTORY_LIMIT);
  io?.to(showcaseRooms(accountIds)).emit("roll:result", entry);
  if (entry.kind === "initiative" && !entry.tokenId) void recordInitiative(entry);
}

/**
 * Puts a revealed initiative into the turn order of the live scene (every token of that character there).
 */
async function recordInitiative(entry: IRollResult): Promise<void> {
  const total = entry.rows[0]?.outcome.total;
  if (total === undefined || !entry.characterId) return;
  try {
    const delivery = await arenaTurnController.recordInitiative(entry.characterId, total);
    if (delivery) broadcastTurnOrder(delivery);
  } catch (error) {
    console.error("recordInitiative failed:", error);
  }
}

/**
 * Sends a turn order: the whole order to the GM and, for the live scene, the players' copy (without hidden
 * tokens) to everyone else.
 */
export function broadcastTurnOrder({ gm, table }: IArenaTurnDelivery): void {
  io?.to(GM_ROOM).emit("arena:turns", gm);
  if (table) io?.to(TABLE_ROOM).except(GM_ROOM).emit("arena:turns", table);
}

/**
 * Delivers again the turn order of scenes whose tokens were hidden, shown or removed (the players' copy follows
 * what they may see).
 */
async function refreshTurnOrders(sceneIds: Iterable<string>): Promise<void> {
  for (const sceneId of new Set(sceneIds)) {
    try {
      const delivery = await arenaTurnController.delivery(sceneId);
      if (delivery) broadcastTurnOrder(delivery);
    } catch (error) {
      console.error("refreshTurnOrders failed:", error);
    }
  }
}

/**
 * Pushes new feature tags of a character to the GM and to every account with access to it.
 */
export function broadcastCharacterFeatures(event: ICharacterFeaturesEvent): void {
  io?.to([characterRoom(event.id), GM_ROOM]).emit("character:features", event);
}

/**
 * Sends each account the Marca share it may see now (after its access to characters changed).
 */
export async function refreshMarkedShare(accountIds: string[]): Promise<void> {
  for (const accountId of accountIds) {
    const result = await markedController.current({ accountId, role: "PLAYER" });
    if (!isErrorResult(result)) io?.to(accountRoom(accountId)).emit("marked:share", result.payload);
  }
}

/**
 * Follows a character that lost the Marca or was deleted: its pending proposal is cancelled, the share it
 * started ends, and every Marcado gets the share that is still active. A character that gained the Marca
 * just receives the active share.
 */
export async function syncMarkedCharacter(characterId: string): Promise<void> {
  try {
    const released = await markedController.release(characterId);
    if (released.resolution) {
      broadcastMarkedResolved({
        resolution: released.resolution,
        characterIds: released.involvedIds,
      });
    }
    broadcastMarkedShare(released.share, released);
    if (!released.stillMarked) io?.to(characterRoom(characterId)).emit("marked:share", null);
  } catch (error) {
    console.error("syncMarkedCharacter failed:", error);
  }
}

const arenaRoom = (audience: ArenaAudience) => (audience === "table" ? TABLE_ROOM : GM_ROOM);

/**
 * Sends the fog while the GM paints at most once per `FOG_BROADCAST_MS`, always ending with the newest one: each
 * event carries the whole mask, so the ones in between add nothing.
 */
const broadcastFog = createLatestThrottle<IArenaWorldChange<IArenaWorldFogEvent>>(
  ({ value, audience }) => io?.to(arenaRoom(audience)).emit("arena:world-fog", value),
  FOG_BROADCAST_MS,
  (change, than) => change.value.fogVersion < than.value.fogVersion,
);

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
 * Pushes a created or changed token to who may see it (players never get a name the GM hid). A token that left the players' view (hidden) is removed
 * from their tabs; GM sockets are also in the table room, so they are excluded from that removal.
 */
export function broadcastArenaToken({
  token,
  audience,
  previousAudience,
  status,
}: IArenaTokenChange): void {
  io?.to(GM_ROOM).emit("arena:token", token);
  if (audience === "table")
    io?.to(TABLE_ROOM).except(GM_ROOM).emit("arena:token", tokenForPlayers(token));
  if (audience === "gm" && previousAudience === "table") {
    io?.to(TABLE_ROOM)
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
    io?.to(arenaRoom(audience)).emit("arena:effect", event);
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
  if (players.length > 0) io?.to(TABLE_ROOM).except(GM_ROOM).emit("arena:tokens", players);
  if (gm.length > 0) io?.to(GM_ROOM).emit("arena:tokens", gm);
  if (hiddenFromTable.length > 0)
    io?.to(TABLE_ROOM).except(GM_ROOM).emit("arena:tokens-removed", hiddenFromTable);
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
  if (groups.table.length > 0) io?.to(TABLE_ROOM).emit("arena:tokens-removed", groups.table);
  if (groups.gm.length > 0) io?.to(GM_ROOM).emit("arena:tokens-removed", groups.gm);
  void refreshTurnOrders(removals.map((removal) => removal.event.sceneId));
}

/**
 * Tells who could see a token that it was removed.
 */
export function broadcastArenaTokenRemoved({ event, audience }: IArenaTokenRemoval): void {
  io?.to(arenaRoom(audience)).emit("arena:token-removed", event);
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
  io?.to(arenaRoom(audience)).emit("arena:scene", { sceneId, libraryOnly });
}

/**
 * Asks tabs to refetch the Arena after a change outside it (access to a character or its deletion):
 * the given accounts and the GM, or the whole table when no account is given.
 */
export function broadcastArenaRefresh(accountIds?: string[]): void {
  const rooms = accountIds ? [GM_ROOM, ...accountIds.map(accountRoom)] : [TABLE_ROOM];
  io?.to(rooms).emit("arena:scene", { sceneId: null });
}
