export interface SheetAlertsProps {
  saveError: string | null;
  rollError: string | null;
  onRetrySave: () => void;
  onDismissRollError: () => void;
}
