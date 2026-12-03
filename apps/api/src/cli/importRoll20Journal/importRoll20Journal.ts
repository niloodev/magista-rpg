import { lstat, readdir, readFile } from "node:fs/promises";
import { join, parse, resolve } from "node:path";

import { isErrorResult, type IFolder, type IJournalSummary } from "@magista/shared";

import { accountController } from "@/core/controllers/account";
import { imageLibraryController } from "@/core/controllers/imageLibrary";
import { journalController } from "@/core/controllers/journal";
import { imageAssets } from "@/core/controllers/mediaAsset";
import { disconnectDatabase } from "@/core/services/database";
import { ensureBucket } from "@/core/services/media";

import {
  CLI_VIEWER,
  HANDOUT_FILE,
  HANDOUT_IMAGE_BASE,
  MAX_DEPTH,
} from "./importRoll20Journal.constants";
import type { IRoll20Handout, IRoll20JournalFolder } from "./importRoll20Journal.types";
import {
  accessOf,
  fitJournalName,
  parseHandout,
  parseJournalArgs,
  splitDirName,
} from "./importRoll20Journal.utils";

const fail = (message: string): never => {
  throw new Error(message);
};

async function refuseLink(path: string): Promise<void> {
  if ((await lstat(path)).isSymbolicLink()) fail(`links simbólicos não são aceitos: ${path}`);
}

/**
 * Reads a folder of the export: a subfolder with `handout.json` is a handout, any other subfolder is a journal
 * folder (read again, up to `MAX_DEPTH`). Symbolic links are refused at every level.
 */
async function readFolder(path: string, dir: string, depth: number): Promise<IRoll20JournalFolder> {
  await refuseLink(path);
  const { index, name } = splitDirName(dir);
  const folder: IRoll20JournalFolder = { dir, index, name, handouts: [], folders: [] };
  const entries = (await readdir(path, { withFileTypes: true })).filter((entry) =>
    entry.isDirectory(),
  );
  for (const entry of entries) {
    const child = join(path, entry.name);
    await refuseLink(child);
    const files = await readdir(child);
    if (files.includes(HANDOUT_FILE)) {
      await refuseLink(join(child, HANDOUT_FILE));
      try {
        const raw: unknown = JSON.parse(
          (await readFile(join(child, HANDOUT_FILE))).toString("utf8"),
        );
        const handout = parseHandout(entry.name, raw);
        if (handout) folder.handouts.push(handout);
        else console.warn(`- ${entry.name}: handout.json inválido, ignorado`);
      } catch {
        console.warn(`- ${entry.name}: handout.json ilegível, ignorado`);
      }
    } else if (depth < MAX_DEPTH) {
      folder.folders.push(await readFolder(child, entry.name, depth + 1));
    }
  }
  folder.handouts.sort((a, b) => a.index - b.index || a.dir.localeCompare(b.dir));
  folder.folders.sort((a, b) => a.index - b.index || a.dir.localeCompare(b.dir));
  return folder;
}

/** The handout image (`avatar.*` beside the `handout.json`), or null when there is none. */
async function readImage(folderPath: string, handout: IRoll20Handout): Promise<Buffer | null> {
  const path = join(folderPath, handout.dir);
  const file = (await readdir(path)).find(
    (name) => parse(name).name.toLowerCase() === HANDOUT_IMAGE_BASE,
  );
  if (!file) return null;
  await refuseLink(join(path, file));
  return readFile(join(path, file));
}

async function run(): Promise<void> {
  const options = parseJournalArgs(process.argv.slice(2), process.env.INIT_CWD ?? ".", resolve);
  const tree = await readFolder(options.root, "", 0);
  await ensureBucket();

  const accounts = await accountController.listAccounts(CLI_VIEWER);
  if (isErrorResult(accounts)) return fail(accounts.error);
  const accountIdOf = new Map(
    accounts.payload
      .filter((account) => account.role === "PLAYER")
      .map((account) => [account.login.toLowerCase(), account.id]),
  );
  for (const [roll20Id, login] of options.players)
    if (!accountIdOf.has(login.toLowerCase()))
      fail(`--player ${roll20Id}=${login}: não há conta de jogador "${login}"`);

  const images = await imageLibraryController.list(CLI_VIEWER);
  if (isErrorResult(images)) return fail(images.error);
  const imageFolder =
    images.payload.folders.find(
      (folder) =>
        folder.parentId === null && folder.name.toLowerCase() === options.imageFolder.toLowerCase(),
    ) ??
    (await (async () => {
      const created = await imageLibraryController.createFolder(CLI_VIEWER, {
        name: options.imageFolder,
        parentId: null,
      });
      return isErrorResult(created) ? fail(`pasta de imagens: ${created.error}`) : created.payload;
    })());

  const journal = await journalController.list(CLI_VIEWER);
  if (isErrorResult(journal)) return fail(journal.error);
  const folders: IFolder[] = [...journal.payload.folders];
  const documents: IJournalSummary[] = [...journal.payload.documents];

  const ensureFolder = async (name: string, parentId: string | null) => {
    const found = folders.find(
      (folder) => folder.parentId === parentId && folder.name.toLowerCase() === name.toLowerCase(),
    );
    if (found) return found.id;
    const created = await journalController.createFolder(CLI_VIEWER, { name, parentId });
    if (isErrorResult(created)) return fail(`pasta "${name}": ${created.error}`);
    folders.push(created.payload.value);
    return created.payload.value.id;
  };

  let failures = 0;
  const unmapped = new Set<string>();

  const importHandout = async (
    folderPath: string,
    handout: IRoll20Handout,
    folderId: string | null,
  ) => {
    const label =
      folderPath === options.root ? handout.dir : `${parse(folderPath).base}/${handout.dir}`;
    const existing = documents.find(
      (document) =>
        document.folderId === folderId &&
        document.name.toLowerCase() === handout.name.toLowerCase(),
    );
    if (existing && !options.force) {
      console.log(`= ${label}: já existe, pulado`);
      return;
    }
    let documentId = existing?.id;
    if (!documentId) {
      const created = await journalController.create(CLI_VIEWER, { name: handout.name, folderId });
      if (isErrorResult(created)) return fail(created.error);
      documentId = created.payload.value.id;
      documents.push(created.payload.value);
    }
    const image = await readImage(folderPath, handout);
    if (image) {
      const stored = await imageAssets.ingest(image, {
        name: handout.name,
        folderId: imageFolder.id,
        linked: true,
      });
      if (!stored) return fail("a imagem não é PNG, JPG, WEBP ou GIF");
      const linked = await journalController.setImageFromAsset(CLI_VIEWER, documentId, {
        assetId: stored.id,
      });
      if (isErrorResult(linked)) return fail(linked.error);
    }
    const access = accessOf(handout.audience, options.players);
    for (const id of access.unmapped) unmapped.add(id);
    const shared = await journalController.setAccess(CLI_VIEWER, documentId, {
      all: access.all,
      accountIds: access.logins.flatMap((login) => accountIdOf.get(login.toLowerCase()) ?? []),
    });
    if (isErrorResult(shared)) return fail(shared.error);
    const who = access.all
      ? "todos os jogadores"
      : access.logins.length > 0
        ? access.logins.join(", ")
        : "só o Mestre";
    console.log(`${existing ? "~" : "+"} ${label}: ${image ? "com imagem" : "sem imagem"}, ${who}`);
  };

  const importFolder = async (
    folder: IRoll20JournalFolder,
    path: string,
    parentId: string | null,
  ): Promise<void> => {
    for (const child of folder.folders) {
      const childId = await ensureFolder(fitJournalName(child.name), parentId);
      await importFolder(child, join(path, child.dir), childId);
    }
    for (const handout of folder.handouts) {
      try {
        await importHandout(path, handout, parentId);
      } catch (error) {
        failures += 1;
        console.error(`x ${handout.dir}: ${error instanceof Error ? error.message : error}`);
      }
    }
  };

  await importFolder(tree, options.root, null);
  if (unmapped.size > 0)
    console.warn(
      `! jogadores do Roll20 sem conta (use --player "<id>=<login>"): ${[...unmapped].join(", ")}`,
    );
  if (failures > 0) process.exitCode = 1;
}

run()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => void disconnectDatabase());
