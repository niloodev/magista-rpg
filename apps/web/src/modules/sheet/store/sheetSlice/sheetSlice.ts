import type { StateCreator } from "zustand";

import type { AppStore } from "@/modules/shell/store/appSlice/appSlice.types";

import { defaultSheetState, EMPTY_SHEET_ENTRY } from "./sheetSlice.constants";
import type { SheetSlice } from "./sheetSlice.types";
import {
  hasUnsavedWork,
  updateEntry,
  withRemoteCharacter,
  withSavedRevision,
} from "./sheetSlice.utils";

export const createSheetSlice: StateCreator<AppStore, [], [], SheetSlice> = (set, get) => ({
  ...defaultSheetState,
  startSheetLoad: (characterId) =>
    set((state) => {
      const accountId = state.session.data?.account.id ?? null;
      const entry = state.sheets[characterId];
      if (entry && entry.accountId === accountId && hasUnsavedWork(entry)) return state;
      return {
        sheets: {
          ...state.sheets,
          [characterId]: { ...EMPTY_SHEET_ENTRY, status: "loading", accountId },
        },
      };
    }),
  finishSheetLoad: (character) =>
    set((state) => {
      const viewerIsGm = state.session.data?.account.role === "GM";
      return updateEntry(state, character.id, (entry) =>
        entry.character
          ? withRemoteCharacter(entry, character, viewerIsGm)
          : {
              ...EMPTY_SHEET_ENTRY,
              status: "ready",
              accountId: entry.accountId,
              character,
              baseResources: character.sheet.resources,
            },
      );
    }),
  failSheetLoad: (characterId, error) =>
    set((state) =>
      updateEntry(state, characterId, (entry) =>
        hasUnsavedWork(entry) && entry.accountId === (state.session.data?.account.id ?? null)
          ? { ...entry, error }
          : { ...EMPTY_SHEET_ENTRY, status: "error", accountId: entry.accountId, error },
      ),
    ),
  editSheet: (characterId, mutator) =>
    set((state) =>
      updateEntry(state, characterId, (entry) => {
        if (!entry.character) return null;
        const draft = structuredClone(entry.character.sheet);
        mutator(draft);
        return {
          ...entry,
          character: { ...entry.character, sheet: draft },
          revision: entry.revision + 1,
          saveStatus: "pending",
        };
      }),
    ),
  markSheetSaving: (characterId) =>
    set((state) =>
      updateEntry(state, characterId, (entry) => ({
        ...entry,
        saveStatus: "saving",
        savingResources: entry.character?.sheet.resources ?? null,
      })),
    ),
  markSheetSaved: (characterId, revision, updatedAt) =>
    set((state) =>
      updateEntry(state, characterId, (entry) =>
        entry.character ? withSavedRevision(entry, entry.character, revision, updatedAt) : null,
      ),
    ),
  markSheetSaveFailed: (characterId, error) =>
    set((state) =>
      updateEntry(state, characterId, (entry) =>
        entry.character ? { ...entry, saveStatus: "error", saveError: error } : null,
      ),
    ),
  releaseSheet: (characterId) =>
    set((state) => {
      const entry = state.sheets[characterId];
      if (!entry || hasUnsavedWork(entry)) return state;
      const sheets = { ...state.sheets };
      delete sheets[characterId];
      return { sheets };
    }),
  dropSheet: (characterId, error) =>
    set((state) =>
      updateEntry(state, characterId, (entry) => ({
        ...EMPTY_SHEET_ENTRY,
        status: "error",
        accountId: entry.accountId,
        error,
      })),
    ),
  replaceCharacter: (character) =>
    set((state) =>
      updateEntry(state, character.id, (entry) => ({
        ...entry,
        character,
        savedRevision: entry.revision,
        saveStatus: "saved",
        saveError: null,
        baseResources: character.sheet.resources,
      })),
    ),
  applySheetImages: ({ id, ...images }) =>
    set((state) =>
      updateEntry(state, id, (entry) =>
        entry.character ? { ...entry, character: { ...entry.character, ...images } } : null,
      ),
    ),
  applySheetFeatures: ({ id, features }) =>
    set((state) =>
      updateEntry(state, id, (entry) =>
        entry.character ? { ...entry, character: { ...entry.character, features } } : null,
      ),
    ),
  applyRemoteCharacter: (character) =>
    set((state) => {
      const viewerIsGm = state.session.data?.account.role === "GM";
      return updateEntry(state, character.id, (entry) =>
        entry.character ? withRemoteCharacter(entry, character, viewerIsGm) : null,
      );
    }),
  applyRemoteResources: ({ id, resources, previousUpdatedAt, updatedAt }) => {
    const current = get().sheets[id]?.character;
    if (!current || current.updatedAt >= updatedAt) return true;
    if (current.updatedAt !== previousUpdatedAt) return false;
    get().applyRemoteCharacter({
      ...current,
      sheet: { ...current.sheet, resources },
      updatedAt,
    });
    return true;
  },
});
