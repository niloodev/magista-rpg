import { createEmptySheet } from "@magista/shared";

import { getDatabase } from "@/core/services/database";

import { TEST_DATABASE_URL } from "./database.constants";
import { disposableDatabaseName } from "./database.utils";

/**
 * Empties every table the model tests write to.
 */
export async function resetDatabase(): Promise<void> {
  disposableDatabaseName(TEST_DATABASE_URL);
  await getDatabase().$executeRaw`
    TRUNCATE "accounts", "characters", "character_folders", "arena_scenes", "arena_scene_folders",
      "media_assets", "media_folders", "journal_documents", "journal_folders" CASCADE`;
}

export async function createTestCharacter(
  name: string,
  data: { folderId?: string | null; position?: number; health?: [number, number] } = {},
) {
  const { health, ...rest } = data;
  const sheet = createEmptySheet();
  if (health) sheet.resources.health = { current: health[0], max: health[1] };
  return getDatabase().character.create({ data: { name, sheet, sheetVersion: 1, ...rest } });
}

export async function createTestScene(
  name: string,
  data: { folderId?: string | null; position?: number } = {},
) {
  return getDatabase().arenaScene.create({ data: { name, ...data } });
}

export async function createTestImage(
  name: string,
  data: { folderId?: string | null; position?: number; linkedAt?: Date } = {},
) {
  const id = crypto.randomUUID();
  return getDatabase().mediaAsset.create({
    data: {
      id,
      name,
      hash: id,
      key: `assets/${id}.webp`,
      width: 10,
      height: 10,
      bytes: 10,
      contentType: "image/webp",
      ...data,
    },
  });
}

export async function createTestDocument(
  name: string,
  data: { folderId?: string | null; position?: number; imageKey?: string } = {},
) {
  return getDatabase().journalDocument.create({ data: { name, ...data } });
}
