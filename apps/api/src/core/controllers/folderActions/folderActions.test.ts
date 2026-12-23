import { moveLibraryItemInputSchema } from "@magista/shared";
import { describe, expect, it, vi } from "vitest";

import { createFolderActions } from "./folderActions";

const FOLDER_ID = "7a1f6f0e-3f0c-4c55-9d0e-1b2c3d4e5f60";
const PLAYER = { accountId: "player", role: "PLAYER" } as const;
const MOVE = { kind: "folder", id: FOLDER_ID, parentId: null, index: 0 };

function setup() {
  const folders = {
    list: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    rename: vi.fn(),
    remove: vi.fn(),
    moveFolder: vi.fn(),
  };
  const moveLeaf = vi.fn();
  const actions = createFolderActions<string>({
    folders,
    errors: {
      gmOnly: "gmOnly",
      folderNotFound: "folderNotFound",
      invalidName: "invalidName",
      invalidMove: "invalidMove",
      invalidFolderMove: "invalidFolderMove",
    },
    moveSchema: moveLibraryItemInputSchema,
    moveLeaf,
    failed: () => ({ error: "unexpected" }),
  });
  return { actions, touched: [...Object.values(folders), moveLeaf] };
}

type Actions = ReturnType<typeof setup>["actions"];

describe("createFolderActions", () => {
  it.each<[string, (actions: Actions) => Promise<unknown>]>([
    ["criar", (actions) => actions.createFolder(PLAYER, { name: "Vilões", parentId: null })],
    ["renomear", (actions) => actions.renameFolder(PLAYER, FOLDER_ID, { name: "Vilões" })],
    ["excluir", (actions) => actions.deleteFolder(PLAYER, FOLDER_ID)],
    ["mover pasta", (actions) => actions.moveItem(PLAYER, MOVE)],
    ["mover item", (actions) => actions.moveItem(PLAYER, { ...MOVE, kind: "character" })],
  ])("recusa o jogador ao %s, sem tocar no banco", async (_name, act) => {
    const { actions, touched } = setup();
    expect(await act(actions)).toEqual({ error: "gmOnly" });
    for (const model of touched) expect(model).not.toHaveBeenCalled();
  });
});
