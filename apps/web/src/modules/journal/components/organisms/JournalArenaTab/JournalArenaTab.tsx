"use client";

import { JournalTree } from "../JournalTree";
import { useJournalArenaTab } from "./JournalArenaTab.hook";

/**
 * The "Jornal" tab of the Arena sidebar: the journal tree, opening documents in floating windows.
 */
export function JournalArenaTab() {
  const { open } = useJournalArenaTab();
  return <JournalTree onOpen={open} />;
}
