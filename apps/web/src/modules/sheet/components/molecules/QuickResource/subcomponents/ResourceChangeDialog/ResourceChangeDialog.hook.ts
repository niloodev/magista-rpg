"use client";

import { applyResourceChange, type ArenaChangeKind } from "@magista/shared";
import { useId, useState, type FormEvent } from "react";

import type { ResourceChangeDialogProps } from "./ResourceChangeDialog.types";

/**
 * The typed amount and what each choice would leave, by the same rule the Arena uses (damage stops at 0, healing
 * at the maximum). Applying closes the dialog; Enter deals damage.
 */
export function useResourceChangeDialog({
  resource,
  onCurrentChange,
  onClose,
}: ResourceChangeDialogProps) {
  const id = useId();
  const [amount, setAmount] = useState<number | null>(null);

  const leaves = (kind: ArenaChangeKind) =>
    amount ? (applyResourceChange(resource, kind, amount).current ?? 0) : null;
  const apply = (kind: ArenaChangeKind) => {
    const current = leaves(kind);
    if (current === null) return;
    onCurrentChange(current);
    onClose();
  };

  return {
    formId: `${id}-form`,
    amountId: `${id}-amount`,
    amount,
    setAmount,
    afterDamage: leaves("damage"),
    afterHeal: leaves("heal"),
    onSubmit: (event: FormEvent) => {
      event.preventDefault();
      apply("damage");
    },
    onHeal: () => apply("heal"),
  };
}
