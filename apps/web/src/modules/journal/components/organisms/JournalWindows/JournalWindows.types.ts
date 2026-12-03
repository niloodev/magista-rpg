export interface JournalWindowsProps {
  /** Width taken by the side panels (windows open between them). */
  panels: { left: number; right: number };
}

export interface IJournalWindow {
  id: string;
  name: string;
  /** Fixed place while open (cascade step and DOM order). */
  slot: number;
  zIndex: number;
}
