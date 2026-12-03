export interface ITooltipAnchor {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface TooltipProps {
  /** Text shown; the target keeps its own accessible name (the tooltip is `aria-hidden`). */
  text: string;
  /** Box of the target in viewport pixels, or null to hide. */
  anchor: ITooltipAnchor | null;
}
