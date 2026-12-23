"use client";

import { useMemo } from "react";

import { type ITreeLeaf, searchLeaves } from "@/shared/tree";

import { RESULT_SLOTS } from "./TreeSearchResults.constants";
import type { TreeSearchResultsProps } from "./TreeSearchResults.types";

/**
 * What replaces a `FolderTree` while searching: every matching leaf in a flat list, with the folder it lives in.
 */
export function TreeSearchResults<L extends ITreeLeaf>({
  folders,
  leaves,
  query,
  resultLabel,
  rootLabel,
  renderLeaf,
}: TreeSearchResultsProps<L>) {
  const results = useMemo(
    () => searchLeaves({ folders, leaves }, query, rootLabel),
    [folders, leaves, query, rootLabel],
  );
  return (
    <div className="flex flex-col gap-2">
      <p aria-live="polite" className="font-sans text-xs text-muted-strong">
        {resultLabel(results.length)}
      </p>
      <ul className="space-y-3">
        {results.map(({ leaf, path }) => (
          <li key={leaf.id}>
            {renderLeaf(leaf, RESULT_SLOTS)}
            <p className="mt-1 truncate px-1 font-sans text-xs text-muted-strong">{path}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
