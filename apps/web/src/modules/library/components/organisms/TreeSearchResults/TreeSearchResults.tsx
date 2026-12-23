"use client";

import { useMemo } from "react";

import type { ITreeLeaf } from "@/modules/library/library.types";
import { searchLeaves } from "@/modules/library/library.utils";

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
  renderLeaf,
}: TreeSearchResultsProps<L>) {
  const results = useMemo(() => searchLeaves({ folders, leaves }, query), [folders, leaves, query]);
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
