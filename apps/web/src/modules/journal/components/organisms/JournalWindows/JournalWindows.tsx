"use client";

import { memo } from "react";

import {
  JOURNAL_TEXTS,
  JOURNAL_WINDOW_LAYOUT,
  JOURNAL_WINDOW_MIN_SIZE,
} from "@/modules/journal/journal.constants";
import { FloatingWindow } from "@/shared/components/organisms";

import { JournalReader } from "../JournalReader";
import { useJournalWindows } from "./JournalWindows.hook";
import type { JournalWindowsProps } from "./JournalWindows.types";

/**
 * Documents open over the Arena in floating windows (several at once, the pressed one comes to the front).
 */
export const JournalWindows = memo(function JournalWindows(props: JournalWindowsProps) {
  const { windows, rectOf, onRectChange, onActivate, onClose } = useJournalWindows(props);
  return (
    <>
      {windows.map((item) => (
        <FloatingWindow
          key={item.id}
          title={JOURNAL_TEXTS.windowTitle(item.name)}
          rect={rectOf(item.id, item.slot)}
          zIndex={item.zIndex}
          minSize={JOURNAL_WINDOW_MIN_SIZE}
          minTop={JOURNAL_WINDOW_LAYOUT.minTop}
          onRectChange={(rect, commit) => onRectChange(item.id, rect, commit)}
          onActivate={() => onActivate(item.id)}
          onClose={() => onClose(item.id)}
          closeLabel={JOURNAL_TEXTS.closeWindow(item.name)}
        >
          <div className="p-5">
            <JournalReader documentId={item.id} />
          </div>
        </FloatingWindow>
      ))}
    </>
  );
});
