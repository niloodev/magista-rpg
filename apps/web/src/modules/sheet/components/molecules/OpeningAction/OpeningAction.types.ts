export interface OpeningActionProps {
  name: string;
  effect: string;
  cost: number;
  rolls: boolean;
  available: boolean;
  /** The spend was just shown on the table ("Na mesa" for a few seconds). */
  sent?: boolean;
  onSpend: () => void;
}
