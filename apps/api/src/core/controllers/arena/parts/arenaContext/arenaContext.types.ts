import type { IArenaToken } from "@magista/shared";

import type { IUpdateArenaTokenRow } from "@/core/models/arenaToken";

import type { IViewer } from "../../../controllers.types";
import type { arenaErrors } from "../../arena.errors";
import type { IArenaControllerDeps, IArenaTokenChange } from "../../arena.types";

export interface IArenaContext extends IArenaControllerDeps {
  /** Logs an unexpected failure and answers with the generic message. */
  failed: (action: string, error: unknown) => { error: typeof arenaErrors.unexpected };
  isId: (value: unknown) => value is string;
  /** Waits for a cleanup of stored files; a failure is only logged. */
  cleanup: (task: Promise<void>) => Promise<void>;
  measureOldMaps: () => Promise<void>;
  /** The tokens among `ids` this viewer controls, and whether some visible one was refused. */
  authorizeMany: (
    viewer: IViewer,
    ids: string[],
  ) => Promise<{ allowed: IArenaToken[]; forbidden: boolean; activeSceneId: string | null }>;
  /** Whether everyone picked to see a status is a player account. */
  validViewers: (patches: IUpdateArenaTokenRow[]) => Promise<boolean>;
  storePatches: (
    patches: { id: string; patch: IUpdateArenaTokenRow }[],
    before: Map<string, IArenaToken>,
  ) => Promise<IArenaTokenChange[]>;
}
