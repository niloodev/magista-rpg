import { JOURNAL_NAME_MAX_LENGTH } from "@magista/shared";

import { DEFAULT_IMAGE_FOLDER, ROLL20_ALL_PLAYERS, USAGE } from "./importRoll20Journal.constants";
import type {
  IHandoutAccess,
  IRoll20Handout,
  IRoll20JournalOptions,
} from "./importRoll20Journal.types";

/**
 * Order and name of an export folder ("012 - Carta de Amor" → 12, "Carta de Amor").
 */
export function splitDirName(dir: string): { index: number; name: string } {
  const match = /^(\d+)\s*-\s*(.+)$/.exec(dir);
  return match
    ? { index: Number.parseInt(match[1] ?? "0", 10), name: (match[2] ?? dir).trim() }
    : { index: Number.MAX_SAFE_INTEGER, name: dir.trim() };
}

/**
 * Cuts a name to the journal limit.
 */
export function fitJournalName(name: string): string {
  return name.slice(0, JOURNAL_NAME_MAX_LENGTH).trimEnd();
}

/**
 * Reads a `handout.json` of the export (name and who saw it), or null when it is not a handout.
 */
export function parseHandout(dir: string, raw: unknown): IRoll20Handout | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const { index, name: dirName } = splitDirName(dir);
  const name = typeof value.name === "string" && value.name.trim() ? value.name.trim() : dirName;
  const journals = Array.isArray(value.inplayerjournals)
    ? value.inplayerjournals.filter((id): id is string => typeof id === "string" && id !== "")
    : [];
  return {
    dir,
    index,
    name: fitJournalName(name),
    audience: journals.includes(ROLL20_ALL_PLAYERS) ? "all" : journals,
  };
}

/**
 * Who sees an imported document: every player, or the accounts mapped from the Roll20 players (ids without a
 * mapping are reported, and that document stays with the GM only for them).
 */
export function accessOf(
  audience: IRoll20Handout["audience"],
  players: ReadonlyMap<string, string>,
): IHandoutAccess {
  if (audience === "all") return { all: true, logins: [], unmapped: [] };
  const logins = audience.flatMap((id) => players.get(id) ?? []);
  return {
    all: false,
    logins: [...new Set(logins)],
    unmapped: audience.filter((id) => !players.has(id)),
  };
}

/**
 * Reads the command line: the export folder, `--player "<roll20 id>=<login>"` (repeatable),
 * `--image-folder` and `--force`.
 */
export function parseJournalArgs(
  args: string[],
  cwd: string,
  resolvePath: (...parts: string[]) => string,
): IRoll20JournalOptions {
  const players = new Map<string, string>();
  const valued = new Set<number>();
  let imageFolder = DEFAULT_IMAGE_FOLDER;
  args.forEach((arg, at) => {
    const next = args[at + 1];
    if (arg === "--player" && next !== undefined) {
      valued.add(at + 1);
      const split = next.indexOf("=");
      const id = next.slice(0, split).trim();
      const login = next.slice(split + 1).trim();
      if (split <= 0 || !id || !login) throw new Error(`--player inválido: "${next}". ${USAGE}`);
      players.set(id, login);
    }
    if (arg === "--image-folder" && next !== undefined) {
      valued.add(at + 1);
      imageFolder = next.trim() || DEFAULT_IMAGE_FOLDER;
    }
  });
  const folderArg = args.find((arg, at) => !arg.startsWith("--") && !valued.has(at));
  if (!folderArg) throw new Error(USAGE);
  return {
    root: resolvePath(cwd, folderArg),
    players,
    imageFolder,
    force: args.includes("--force"),
  };
}
