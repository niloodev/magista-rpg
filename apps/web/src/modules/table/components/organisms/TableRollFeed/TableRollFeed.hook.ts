import { useApp } from "@/modules/shell/store";

import { NO_PENDING } from "./TableRollFeed.constants";

/** The rolls of the table as they arrive. */
export function useTableRollFeed(withPending: boolean) {
  const rolls = useApp((state) => state.table.rolls);
  const pending = useApp((state) => (withPending ? state.table.pendingRolls : NO_PENDING));
  const loading = useApp(
    (state) => !state.table.rollsLoaded && state.table.connection !== "disconnected",
  );
  return { rolls, pending, loading };
}
