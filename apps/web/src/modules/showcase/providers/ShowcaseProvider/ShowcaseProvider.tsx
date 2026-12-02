"use client";

import { ShowcasePill, ShowcaseViewer } from "@/modules/showcase/components";

import { useShowcaseProvider } from "./ShowcaseProvider.hook";
import type { ShowcaseProviderProps } from "./ShowcaseProvider.types";

/**
 * Global showcase of the table layout: the full screen viewer and, for the GM, the bar of what is shown.
 */
export function ShowcaseProvider({ children }: ShowcaseProviderProps) {
  const { showPill } = useShowcaseProvider();
  return (
    <>
      {children}
      <ShowcaseViewer />
      {showPill && <ShowcasePill />}
    </>
  );
}
