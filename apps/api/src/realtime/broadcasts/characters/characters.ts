import {
  GM_ROOM,
  TABLE_ROOM,
  type ICharacter,
  type ICharacterFeaturesEvent,
  type ICharacterImages,
} from "@magista/shared";

import { arenaController, type IChangedSheet } from "@/core/controllers/arena";

import { accountRoom, characterRoom } from "../../realtime.utils";
import { realtimeServer } from "../../emitter";

/**
 * Pushes a saved sheet to the tabs of every account with access to it and to the GM.
 */
export function broadcastCharacterUpdate(character: ICharacter, origin: string | null): void {
  emitCharacterUpdated(character, origin);
  void broadcastCharacterStatuses([character]);
}

function emitCharacterUpdated(character: ICharacter, origin: string | null): void {
  realtimeServer()
    ?.to([characterRoom(character.id), GM_ROOM])
    .emit("character:updated", { character, origin });
}

function emitCharacterResources({ character, previousUpdatedAt }: IChangedSheet): void {
  const { id, sheet, updatedAt } = character;
  realtimeServer()
    ?.to([characterRoom(id), GM_ROOM])
    .emit("character:resources", {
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
    realtimeServer()
      ?.to(rooms)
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
  realtimeServer()
    ?.to([characterRoom(images.id), GM_ROOM])
    .emit("character:images", images);
}

/**
 * Pushes new feature tags of a character to the GM and to every account with access to it.
 */
export function broadcastCharacterFeatures(event: ICharacterFeaturesEvent): void {
  realtimeServer()
    ?.to([characterRoom(event.id), GM_ROOM])
    .emit("character:features", event);
}

/**
 * Sends the new health and sanity of sheets changed in the Arena.
 */
export function broadcastSheetResources(sheets: IChangedSheet[]): void {
  for (const sheet of sheets) emitCharacterResources(sheet);
  void broadcastCharacterStatuses(sheets.map(({ character }) => character));
}
