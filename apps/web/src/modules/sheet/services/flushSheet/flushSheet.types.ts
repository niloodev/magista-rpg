import type { ControllerResult, ICharacter, ICharacterSheet } from "@magista/shared";

import type { ApiResult } from "@/core/services/http";

export type SaveAttemptOutcome = "saved" | "failed" | "conflict";

export interface SheetSaveSnapshot {
  character: ICharacter | null;
  revision: number;
  savedRevision: number;
}

export interface SheetSaveDeps {
  read: () => SheetSaveSnapshot;
  save: (
    id: string,
    sheet: ICharacterSheet,
    baseUpdatedAt: string,
  ) => Promise<ControllerResult<ICharacter>>;
  fetchLatest: (id: string) => Promise<ApiResult<ICharacter>>;
  markSaving: () => void;
  markSaved: (characterId: string, revision: number, updatedAt: string) => void;
  markFailed: (characterId: string, error: string) => void;
  /** The account lost the sheet (deleted, access removed): its draft can never be saved. */
  drop: (characterId: string, error: string) => void;
  applyRemote: (character: ICharacter) => void;
}
