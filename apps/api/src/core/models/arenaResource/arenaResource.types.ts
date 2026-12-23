import type { ArenaResourceKey, ICharacter, ISheetResource } from "@magista/shared";

/** Computes the new value of a resource, or null to leave it as it is. */
export type ResourceChange = (resource: ISheetResource) => ISheetResource | null;

export interface IArenaResourceTargets {
  /** NPC tokens, whose health and sanity live on the token. */
  npcIds: string[];
  /** Characters, whose health and sanity live on the sheet (each one changes once). */
  characterIds: string[];
}

/** A sheet after the change, and the version it had before. */
export interface IChangedSheet {
  character: ICharacter;
  previousUpdatedAt: string;
}

export interface IArenaResourceModels {
  /**
   * Changes one resource of NPC tokens and sheets in a single transaction, under row locks: either every
   * target changes or none does, so trying again after a failure never applies it twice. Returns what changed;
   * the `updatedAt` of the sheets moves, so no autosave from an older draft overwrites them.
   */
  change: (
    targets: IArenaResourceTargets,
    resource: ArenaResourceKey,
    change: ResourceChange,
  ) => Promise<{ npcIds: string[]; sheets: IChangedSheet[] }>;
}
