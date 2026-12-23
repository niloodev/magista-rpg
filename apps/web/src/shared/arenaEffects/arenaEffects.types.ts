/**
 * What an effect fits best (filters of the picker). `free`: an effect with no action of its own (never the automatic one), usable for anything; `ultimate`: a
 * character's signature spell, the biggest animations (they take over the whole screen).
 */
export type ArenaEffectTag = "damage" | "heal" | "health" | "sanity" | "free" | "ultimate";

/** One effect of the catalog, as the menu and the picker show it. */
export interface IArenaEffectCatalogEntry {
  name: string;
  description: string;
  tags: ArenaEffectTag[];
  /** Tailwind background class of its mark in the list. */
  accent: string;
  /** What the attacker does: flies and strikes, casts an orb or shoots. */
  attack: "lunge" | "cast" | "shot";
}
