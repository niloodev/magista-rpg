"use client";

import {
  BLOCK_KEYS,
  BLOCKS,
  ATTRIBUTE_LABELS,
  blockOutcomes,
  type IOpeningAction,
} from "@magista/shared";

import type { SheetSectionProps } from "@/modules/sheet/sheet.types";

/**
 * Block cards data and the opening spend handler: every spend goes to the table feed (counter-attack through its
 * roll, the others as an "Abertura" card with what is left).
 */
export function useCombatPanel({
  sheet,
  derived,
  onEdit,
  onRoll,
  onPing,
  pingedId,
}: SheetSectionProps) {
  const blocks = BLOCK_KEYS.map((key) => {
    const block = BLOCKS[key];
    const modifier = derived.attributes[block.attribute].modifier;
    return {
      key,
      name: block.name,
      summary: block.summary,
      attribute: ATTRIBUTE_LABELS[block.attribute].short,
      expression:
        modifier === 0 ? "1d20" : `1d20 ${modifier > 0 ? "+" : "-"} ${Math.abs(modifier)}`,
      outcomes: blockOutcomes(key, sheet),
      onRoll: () => onRoll({ kind: "block", key }),
    };
  });

  const spend = (action: IOpeningAction) => {
    onEdit(
      (draft) => void (draft.combat.openings = Math.max(0, draft.combat.openings - action.cost)),
    );
    if (action.rolls) onRoll({ kind: "counterAttack" });
    else onPing({ kind: "opening", id: action.key });
  };

  const setOpenings = (value: number | null) =>
    onEdit((draft) => void (draft.combat.openings = Math.max(0, value ?? 0)));

  return { blocks, openings: sheet.combat.openings, spend, setOpenings, pingedId };
}
