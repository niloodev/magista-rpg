import { WORLD_PARTY_ID } from "@magista/shared";
import type { StateCreator } from "zustand";

import { applyTreeMove, reuseUnchanged } from "@/modules/library/library.utils";
import type { AppStore } from "@/modules/shell/store/appSlice/appSlice.types";

import { defaultArenaState } from "./arenaSlice.constants";
import type { ArenaSlice } from "./arenaSlice.types";
import {
  clearDockTab,
  createReplayLog,
  nextSelection,
  omitKey,
  sameTurnOrder,
  slotsFor,
  upsertToken,
  upsertTokens,
  withCharacterStatus,
  withoutDocked,
  withSheetOnTop,
  withStatusEntries,
} from "./arenaSlice.utils";

export const createArenaSlice: StateCreator<AppStore, [], [], ArenaSlice> = (set, get) => {
  const replay = createReplayLog();
  return {
    ...defaultArenaState,
    startArenaLoad: () => {
      replay.start();
      set((state) => ({
        arena: {
          ...state.arena,
          status: state.arena.view ? state.arena.status : "loading",
          error: null,
        },
      }));
    },
    finishArenaLoad: (view) => {
      const missed = replay.stop();
      set((state) => ({
        arena: {
          ...state.arena,
          status: "ready",
          view: { ...view, tokens: reuseUnchanged(state.arena.view?.tokens ?? [], view.tokens) },
          turnOrder: view.turnOrder,
          error: null,
        },
      }));
      for (const apply of missed) apply();
      set((state) => {
        const present = new Set(state.arena.view?.tokens.map((token) => token.id));
        if (state.arena.view?.world) present.add(WORLD_PARTY_ID);
        return {
          arena: {
            ...state.arena,
            selectedTokenIds: state.arena.selectedTokenIds.filter((id) => present.has(id)),
          },
        };
      });
    },
    failArenaLoad: (error) => {
      replay.stop();
      set((state) => ({
        arena: { ...state.arena, status: state.arena.view ? "ready" : "error", error },
      }));
    },
    applyArenaToken: (token) => {
      replay.record(() => get().applyArenaToken(token));
      set((state) => {
        const view = state.arena.view;
        if (!view || view.scene?.id !== token.sceneId) return state;
        return {
          arena: {
            ...state.arena,
            view: { ...view, tokens: upsertToken(view.tokens, token) },
          },
        };
      });
    },
    removeArenaToken: (event) => {
      replay.record(() => get().removeArenaToken(event));
      const { id, sceneId } = event;
      set((state) => {
        const view = state.arena.view;
        if (!view || view.scene?.id !== sceneId) return state;
        return {
          arena: {
            ...state.arena,
            view: { ...view, tokens: view.tokens.filter((token) => token.id !== id) },
            selectedTokenIds: state.arena.selectedTokenIds.filter((selected) => selected !== id),
          },
        };
      });
    },
    applyArenaTokens: (tokens) => {
      replay.record(() => get().applyArenaTokens(tokens));
      set((state) => {
        const view = state.arena.view;
        const sceneId = view?.scene?.id;
        const incoming = tokens.filter((token) => token.sceneId === sceneId);
        if (!view || incoming.length === 0) return state;
        return {
          arena: {
            ...state.arena,
            view: { ...view, tokens: upsertTokens(view.tokens, incoming) },
          },
        };
      });
    },
    removeArenaTokens: (events) => {
      replay.record(() => get().removeArenaTokens(events));
      set((state) => {
        const view = state.arena.view;
        const sceneId = view?.scene?.id;
        const gone = new Set(
          events.filter((event) => event.sceneId === sceneId).map((event) => event.id),
        );
        if (!view || gone.size === 0) return state;
        return {
          arena: {
            ...state.arena,
            view: { ...view, tokens: view.tokens.filter((token) => !gone.has(token.id)) },
            selectedTokenIds: state.arena.selectedTokenIds.filter(
              (selected) => !gone.has(selected),
            ),
          },
        };
      });
    },
    placeArenaTokens: (moves) =>
      set((state) => {
        const view = state.arena.view;
        if (!view) return state;
        const byId = new Map(
          moves
            .filter((move) =>
              view.tokens.some(
                (token) => token.id === move.tokenId && (token.x !== move.x || token.y !== move.y),
              ),
            )
            .map((move) => [move.tokenId, move]),
        );
        if (byId.size === 0) return state;
        return {
          arena: {
            ...state.arena,
            view: {
              ...view,
              tokens: view.tokens.map((token) => {
                const move = byId.get(token.id);
                return move ? { ...token, x: move.x, y: move.y } : token;
              }),
            },
          },
        };
      }),
    patchArenaTokens: (patches) =>
      set((state) => {
        const view = state.arena.view;
        if (!view) return state;
        const byId = new Map(patches.map((patch) => [patch.id, patch]));
        return {
          arena: {
            ...state.arena,
            view: {
              ...view,
              tokens: view.tokens.map((token) => {
                const patch = byId.get(token.id);
                if (!patch) return token;
                return {
                  ...token,
                  size: patch.size ?? token.size,
                  hidden: patch.hidden ?? token.hidden,
                  name: patch.name ?? token.name,
                };
              }),
            },
          },
        };
      }),
    applyArenaStatus: (event) => {
      replay.record(() => get().applyArenaStatus(event));
      const { sceneId, entries } = event;
      set((state) => {
        const view = state.arena.view;
        if (!view || view.scene?.id !== sceneId || entries.length === 0) return state;
        return {
          arena: { ...state.arena, view: { ...view, ...withStatusEntries(view, entries) } },
        };
      });
    },
    applyArenaTurns: (order) => {
      replay.record(() => get().applyArenaTurns(order));
      set((state) => {
        const view = state.arena.view;
        if (view?.scene?.id !== order.sceneId || sameTurnOrder(state.arena.turnOrder, order))
          return state;
        return { arena: { ...state.arena, turnOrder: order } };
      });
    },
    markTurnRolling: ({ sceneId, tokenIds, revealInMs }, now) =>
      set((state) => {
        if (state.arena.view?.scene?.id !== sceneId || tokenIds.length === 0) return state;
        const turnRolling = { ...state.arena.turnRolling };
        for (const tokenId of tokenIds) turnRolling[tokenId] = now + revealInMs;
        return { arena: { ...state.arena, turnRolling } };
      }),
    expireTurnRolling: (now) =>
      set((state) => {
        const entries = Object.entries(state.arena.turnRolling);
        const kept = entries.filter(([, revealAt]) => revealAt > now);
        if (kept.length === entries.length) return state;
        return { arena: { ...state.arena, turnRolling: Object.fromEntries(kept) } };
      }),
    applyCharacterStatus: (characterId, status) => {
      replay.record(() => get().applyCharacterStatus(characterId, status));
      set((state) => {
        const view = state.arena.view;
        if (!view) return state;
        const statuses = withCharacterStatus(view, characterId, status);
        if (statuses === view.statuses) return state;
        return { arena: { ...state.arena, view: { ...view, statuses } } };
      });
    },
    selectArenaTokens: (tokenIds, mode) =>
      set((state) => ({
        arena: {
          ...state.arena,
          selectedTokenIds: nextSelection(state.arena.selectedTokenIds, tokenIds, mode),
        },
      })),
    applyWorldParty: (party) => {
      replay.record(() => get().applyWorldParty(party));
      set((state) => {
        const view = state.arena.view;
        if (!view?.world) return state;
        return { arena: { ...state.arena, view: { ...view, world: { ...view.world, party } } } };
      });
    },
    applyWorldFog: (event) => {
      replay.record(() => get().applyWorldFog(event));
      const { fog, fogVersion } = event;
      set((state) => {
        const view = state.arena.view;
        if (!view?.world || fogVersion <= view.world.fogVersion) return state;
        return {
          arena: { ...state.arena, view: { ...view, world: { ...view.world, fog, fogVersion } } },
        };
      });
    },
    setArenaViewScene: (sceneId) =>
      set((state) => ({ arena: { ...state.arena, viewSceneId: sceneId } })),
    startArenaLibraryLoad: () =>
      set((state) => ({
        arena: {
          ...state.arena,
          library: {
            ...state.arena.library,
            status: state.arena.library.status === "ready" ? "ready" : "loading",
            error: null,
          },
        },
      })),
    finishArenaLibraryLoad: ({ scenes, folders }) =>
      set((state) => {
        const present = new Set(folders.map((folder) => folder.id));
        return {
          arena: {
            ...state.arena,
            library: {
              status: "ready",
              scenes: reuseUnchanged(state.arena.library.scenes, scenes),
              folders: reuseUnchanged(state.arena.library.folders, folders),
              error: null,
            },
            expandedFolderIds: state.arena.expandedFolderIds.filter((id) => present.has(id)),
          },
        };
      }),
    failArenaLibraryLoad: (error) =>
      set((state) => ({
        arena: {
          ...state.arena,
          library: {
            ...state.arena.library,
            status: state.arena.library.status === "ready" ? "ready" : "error",
            error,
          },
        },
      })),
    applyArenaLibraryMove: (move) => {
      const { scenes, folders } = get().arena.library;
      const moved = applyTreeMove({ folders, leaves: scenes }, move);
      set((state) => ({
        arena: {
          ...state.arena,
          library: { ...state.arena.library, scenes: moved.leaves, folders: moved.folders },
        },
      }));
      return { scenes, folders };
    },
    restoreArenaLibrary: ({ scenes, folders }) =>
      set((state) => ({
        arena: { ...state.arena, library: { ...state.arena.library, scenes, folders } },
      })),
    toggleArenaFolder: (folderId) =>
      set((state) => {
        const expanded = state.arena.expandedFolderIds;
        return {
          arena: {
            ...state.arena,
            expandedFolderIds: expanded.includes(folderId)
              ? expanded.filter((id) => id !== folderId)
              : [...expanded, folderId],
          },
        };
      }),
    expandArenaFolders: (folderIds) =>
      set((state) => ({
        arena: {
          ...state.arena,
          expandedFolderIds: [...new Set([...state.arena.expandedFolderIds, ...folderIds])],
        },
      })),
    setArenaFolders: (folderIds) =>
      set((state) => ({ arena: { ...state.arena, expandedFolderIds: folderIds } })),
    openArenaSheet: (characterId) =>
      set((state) => {
        const openSheets = withSheetOnTop(state.arena.openSheets, characterId);
        if (openSheets === state.arena.openSheets) return state;
        return {
          arena: {
            ...state.arena,
            openSheets,
            sheetSlots: slotsFor(openSheets, state.arena.sheetSlots, characterId),
          },
        };
      }),
    closeArenaSheet: (characterId) =>
      set((state) => ({
        arena: {
          ...state.arena,
          openSheets: state.arena.openSheets.filter((id) => id !== characterId),
          sheetSlots: omitKey(state.arena.sheetSlots, characterId),
        },
      })),
    dockArenaSheet: (characterId, side) =>
      set((state) => {
        const docked = withoutDocked(state.arena.docked, characterId);
        return {
          arena: {
            ...state.arena,
            openSheets: state.arena.openSheets.filter((id) => id !== characterId),
            sheetSlots: omitKey(state.arena.sheetSlots, characterId),
            docked: { ...docked, [side]: [...docked[side], characterId] },
            dockTab: { ...clearDockTab(state.arena.dockTab, characterId), [side]: characterId },
          },
        };
      }),
    undockArenaSheet: (characterId) =>
      set((state) => {
        const openSheets = withSheetOnTop(state.arena.openSheets, characterId);
        return {
          arena: {
            ...state.arena,
            docked: withoutDocked(state.arena.docked, characterId),
            dockTab: clearDockTab(state.arena.dockTab, characterId),
            openSheets,
            sheetSlots: slotsFor(openSheets, state.arena.sheetSlots, characterId),
          },
        };
      }),
    closeDockedSheet: (characterId) =>
      set((state) => ({
        arena: {
          ...state.arena,
          docked: withoutDocked(state.arena.docked, characterId),
          dockTab: clearDockTab(state.arena.dockTab, characterId),
        },
      })),
    showDockTab: (side, characterId) =>
      set((state) => ({
        arena: { ...state.arena, dockTab: { ...state.arena.dockTab, [side]: characterId } },
      })),
    copyArenaTokens: (tokens) =>
      set((state) => ({ arena: { ...state.arena, tokenClipboard: tokens } })),
    resetArena: () => {
      replay.stop();
      set((state) => ({
        arena: { ...defaultArenaState.arena, tokenClipboard: state.arena.tokenClipboard },
      }));
    },
  };
};
