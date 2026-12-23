import type { RollFeedProps } from "../RollFeed";

export type TableRollFeedProps = Omit<RollFeedProps, "rolls" | "pending" | "loading"> & {
  /** Also shows the rolls whose dice are still in the air. */
  withPending?: boolean;
};
