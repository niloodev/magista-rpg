"use client";

import dynamic from "next/dynamic";

import { useJournalRevealProvider } from "./JournalRevealProvider.hook";
import type { JournalRevealProviderProps } from "./JournalRevealProvider.types";

const JournalSpotlight = dynamic(
  () =>
    import("@/modules/journal/components/organisms/JournalSpotlight").then(
      (module) => module.JournalSpotlight,
    ),
  { loading: () => null },
);

/**
 * Global journal of the table layout: documents the GM reveals open in the spotlight on any screen. The
 * spotlight's code loads only when one opens.
 */
export function JournalRevealProvider({ children }: JournalRevealProviderProps) {
  const { showSpotlight } = useJournalRevealProvider();
  return (
    <>
      {children}
      {showSpotlight && <JournalSpotlight />}
    </>
  );
}
