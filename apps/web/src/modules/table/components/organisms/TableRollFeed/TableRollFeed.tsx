"use client";

import { RollFeed } from "../RollFeed";
import { useTableRollFeed } from "./TableRollFeed.hook";
import type { TableRollFeedProps } from "./TableRollFeed.types";

/**
 * The roll feed following the table by itself, so a new roll redraws the feed and not the whole sheet or Arena
 * around it.
 */
export function TableRollFeed({ withPending = false, ...props }: TableRollFeedProps) {
  return <RollFeed {...props} {...useTableRollFeed(withPending)} />;
}
