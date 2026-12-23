"use client";

import { useEffect } from "react";

import { parseFolderIds } from "@/shared/tree";

import type { UseStoredFoldersProps } from "./useStoredFolders.types";

/**
 * Keeps the open folders of a tree on this device: read once when the tree mounts and written whenever they
 * change, after the tree is loaded. Without storage the folders just last as long as the page.
 */
export function useStoredFolders({
  storageKey,
  expandedFolderIds,
  ready,
  restore,
}: UseStoredFoldersProps) {
  useEffect(() => {
    try {
      restore(parseFolderIds(window.localStorage.getItem(storageKey)));
    } catch {
      return;
    }
  }, [storageKey, restore]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(expandedFolderIds));
    } catch {
      return;
    }
  }, [storageKey, expandedFolderIds, ready]);
}
