export interface JournalTreeSkeletonProps {
  /** Rows at the first level of the tree (the hint from the last visit). */
  rows: number;
  /** The GM's rows have the drag handle, the audience line and the menu. */
  gm: boolean;
  announce?: boolean;
}
