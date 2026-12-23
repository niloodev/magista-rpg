import {
  ROLL_HISTORY_LIMIT,
  ROLL_REVEAL_DELAY_MS,
  TABLE_ROOM,
  type IArenaTurnEntry,
  type IRollResult,
} from "@magista/shared";

import { arenaTurnController, type IArenaTurnRolls } from "@/core/controllers/arenaTurn";

import { pendingOf, restrictJournalHistory, audienceRooms } from "../../realtime.utils";
import { realtimeServer } from "../../emitter";
import { broadcastTurnOrder, emitTurnPending } from "../turns";

/** Recent feed entries; `accountIds` limits who sees one (null: the whole table). */
let recentRolls: { entry: IRollResult; accountIds: string[] | null }[] = [];

/**
 * Feed history a socket may see: everything for the GM, and for a player the entries of the whole table plus
 * those shown to their account.
 */
export function historyFor(accountId: string, isGm: boolean): IRollResult[] {
  return recentRolls
    .filter(({ accountIds }) => isGm || !accountIds || accountIds.includes(accountId))
    .map(({ entry }) => entry);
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
 * Announces a roll to the whole table at once (who rolls what, without the dice) and shares the result once the
 * roller's animation has revealed it, keeping it in the recent history sent to every socket that connects
 * (in memory; persisted history comes with the chat).
 */
export function broadcastRollResult(roll: IRollResult): void {
  realtimeServer()?.to(TABLE_ROOM).emit("roll:pending", pendingOf(roll, ROLL_REVEAL_DELAY_MS));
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

/**
 * Initiatives rolled from the token menu: their lines spin at once, the open character rolls go through the
 * feed (and reach the order on reveal), and the secret values reach the order when the dice would reveal.
 */
export function startTurnRolls(rolls: IArenaTurnRolls, results: IRollResult[]): void {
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
  realtimeServer()?.to(audienceRooms(accountIds)).emit("roll:result", entry);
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
