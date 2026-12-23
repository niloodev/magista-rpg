import { Notice } from "@/shared/components/molecules";

import { SHEET_RETRY_LABEL } from "../../SheetPage.constants";
import type { SheetAlertsProps } from "./SheetAlerts.types";

/** What failed (saving, rolling), stuck to the bottom of the view: the click that failed may be far from the top. */
export function SheetAlerts({
  saveError,
  rollError,
  onRetrySave,
  onDismissRollError,
}: SheetAlertsProps) {
  if (!saveError && !rollError) return null;
  return (
    <div className="sticky bottom-3 z-40 mx-auto mt-4 grid max-w-[640px] gap-2 [&>*]:bg-void-800 [&>*]:shadow-[0_8px_24px_rgba(0,0,0,0.6)]">
      {saveError && (
        <Notice action={{ label: SHEET_RETRY_LABEL, onSelect: onRetrySave }}>{saveError}</Notice>
      )}
      {rollError && <Notice onDismiss={onDismissRollError}>{rollError}</Notice>}
    </div>
  );
}
