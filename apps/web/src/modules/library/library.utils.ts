import {
  CLASS_KEYS,
  CLASSES,
  type ICharacterSummary,
  type IMoveLibraryItemInput,
} from "@magista/shared";

import { applyTreeMove, buildTreeIndex, searchLeaves, type ITreeData } from "@/shared/tree";

import {
  LIBRARY_SHAPE_MAX_ACCESS,
  LIBRARY_SHAPE_MAX_COUNT,
  LIBRARY_SHAPE_MAX_LEVEL,
  LIBRARY_SHAPE_MAX_ROWS,
  LIBRARY_SHAPE_MAX_TEXT,
  ROOT_FOLDER_LABEL,
} from "./library.constants";
import type {
  ILibraryData,
  ILibraryShape,
  ILibraryShapeHint,
  ISearchResult,
  LibraryShapeHintNode,
  LibraryShapeNode,
} from "./library.types";

/**
 * The character library seen as a generic folder tree.
 */
export function toTreeData(data: ILibraryData): ITreeData<ICharacterSummary> {
  return { folders: data.folders, leaves: data.characters };
}

/**
 * Every character whose name matches the query, alphabetically, with its folder path.
 */
export function searchCharacters(data: ILibraryData, query: string): ISearchResult[] {
  return searchLeaves(toTreeData(data), query, ROOT_FOLDER_LABEL).map(({ leaf, path }) => ({
    character: leaf,
    path,
  }));
}

/**
 * Class name and level shown under a character's name.
 */
export function characterSubtitle(character: ICharacterSummary): string {
  return `${CLASSES[character.classKey].name} · Nível ${character.level}`;
}

/**
 * Applies a move locally with the same rules as the API, so drag and drop feels instant.
 */
export function applyMove(data: ILibraryData, move: IMoveLibraryItemInput): ILibraryData {
  const tree = applyTreeMove(toTreeData(data), move);
  return { ...data, folders: tree.folders, characters: tree.leaves };
}

/**
 * "1 ficha", "3 fichas": the count with the right singular or plural word.
 */
export function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

const clampLength = (value: number) =>
  Math.min(Math.max(Math.trunc(value), 1), LIBRARY_SHAPE_MAX_TEXT);

/**
 * Summary under a folder name ("3 fichas · 1 pasta"), shared by the tree and its skeleton.
 */
export function folderSummary(characters: number, subfolders: number): string {
  const parts = [countLabel(characters, "ficha", "fichas")];
  if (subfolders > 0) parts.push(countLabel(subfolders, "pasta", "pastas"));
  return parts.join(" · ");
}

/**
 * Hint of the loaded library for the skeleton cookie, without any personal text: the GM tree (`t`) or the
 * player list (`p`), with only the *length* of names and access logins, plus class index, level and folder
 * counts (game data), capped at `LIBRARY_SHAPE_MAX_ROWS` rows. A folder is marked by a negative name length.
 */
export function libraryShape(
  data: ILibraryData,
  expandedFolderIds: string[],
  logins: Map<string, string>,
  isGm: boolean,
): ILibraryShapeHint {
  const classIndex = (character: ICharacterSummary) =>
    Math.max(CLASS_KEYS.indexOf(character.classKey), 0);
  if (!isGm)
    return {
      p: [...data.characters]
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        .slice(0, LIBRARY_SHAPE_MAX_ROWS)
        .map((character) => [
          clampLength(character.name.length),
          classIndex(character),
          character.level,
        ]),
    };
  let budget = LIBRARY_SHAPE_MAX_ROWS;
  const index = buildTreeIndex(toTreeData(data));
  const expanded = new Set(expandedFolderIds);
  const build = (parentId: string | null): LibraryShapeHintNode[] => {
    const nodes: LibraryShapeHintNode[] = [];
    for (const folder of index.folders(parentId)) {
      if (budget <= 0) return nodes;
      budget -= 1;
      nodes.push([
        -clampLength(folder.name.length),
        index.deepCount(folder.id),
        index.folders(folder.id).length,
        expanded.has(folder.id) ? build(folder.id) : 0,
      ]);
    }
    for (const character of index.leaves(parentId)) {
      if (budget <= 0) return nodes;
      budget -= 1;
      nodes.push([
        clampLength(character.name.length),
        classIndex(character),
        character.level,
        character.accountIds
          .map((id) => logins.get(id))
          .filter((login): login is string => Boolean(login))
          .slice(0, LIBRARY_SHAPE_MAX_ACCESS)
          .map((login) => clampLength(login.length)),
      ]);
    }
    return nodes;
  };
  return { t: build(null) };
}

const readInt = (value: unknown, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(Math.max(Math.trunc(value), min), max)
    : min;

const subtitleOf = (classIndex: unknown, level: unknown) => {
  const key = CLASS_KEYS[readInt(classIndex, 0, CLASS_KEYS.length - 1)] ?? CLASS_KEYS[0];
  return `${CLASSES[key].name} · Nível ${readInt(level, 1, LIBRARY_SHAPE_MAX_LEVEL)}`;
};

function parseShapeNodes(value: unknown, budget: { rows: number }): LibraryShapeNode[] {
  if (!Array.isArray(value)) return [];
  const nodes: LibraryShapeNode[] = [];
  for (const item of value) {
    if (budget.rows <= 0) break;
    if (!Array.isArray(item) || typeof item[0] !== "number") continue;
    const [name, second, third, rest] = item as unknown[];
    budget.rows -= 1;
    if ((name as number) < 0) {
      nodes.push({
        kind: "folder",
        name: clampLength(-(name as number)),
        summary: folderSummary(
          readInt(second, 0, LIBRARY_SHAPE_MAX_COUNT),
          readInt(third, 0, LIBRARY_SHAPE_MAX_COUNT),
        ),
        children: Array.isArray(rest) ? parseShapeNodes(rest, budget) : null,
      });
    } else {
      const access = Array.isArray(rest) ? rest.slice(0, LIBRARY_SHAPE_MAX_ACCESS) : [];
      nodes.push({
        kind: "character",
        name: clampLength(name as number),
        subtitle: subtitleOf(second, third),
        access: access.map((length) => readInt(length, 1, LIBRARY_SHAPE_MAX_TEXT)),
      });
    }
  }
  return nodes;
}

/**
 * Reads the library hint from the cookie into the rows the skeleton draws, ignoring anything malformed.
 */
export function parseLibraryShape(value: unknown): ILibraryShape | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const hint = value as Record<string, unknown>;
  const list = Array.isArray(hint.p) ? hint.p.slice(0, LIBRARY_SHAPE_MAX_ROWS) : [];
  return {
    tree: parseShapeNodes(hint.t, { rows: LIBRARY_SHAPE_MAX_ROWS }),
    list: list
      .filter((row): row is unknown[] => Array.isArray(row))
      .map(([name, classIndex, level]) => ({
        name: readInt(name, 1, LIBRARY_SHAPE_MAX_TEXT),
        subtitle: subtitleOf(classIndex, level),
      })),
  };
}
