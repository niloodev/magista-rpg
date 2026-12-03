"use client";

import { memo } from "react";

import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import { ActionMenu } from "@/shared/components/molecules";

import { JournalRow } from "@/modules/journal/components/molecules";
import { useJournalTreeLeaf } from "./JournalTreeLeaf.hook";
import type { JournalTreeLeafProps } from "./JournalTreeLeaf.types";

export const JournalTreeLeaf = memo(function JournalTreeLeaf({
  document,
  slots,
  isGm,
  selected,
  onOpen,
  onDialog,
}: JournalTreeLeafProps) {
  const { thumbUrl, audience, shared, open, menu } = useJournalTreeLeaf({
    document,
    isGm,
    onOpen,
    onDialog,
  });
  return (
    <JournalRow
      name={document.name}
      thumbUrl={thumbUrl}
      audience={audience}
      shared={shared}
      selected={selected}
      onOpen={open}
      handle={slots.handle}
      dropPosition={slots.dropPosition}
      dimmed={slots.dimmed}
      actions={
        isGm ? (
          <ActionMenu label={JOURNAL_TEXTS.documentActions(document.name)} items={menu} />
        ) : undefined
      }
    />
  );
});
