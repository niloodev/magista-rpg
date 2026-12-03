"use client";

import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import { Button, Icon } from "@/shared/components/atoms";
import { Modal } from "@/shared/components/molecules";

import { JournalReader } from "../JournalReader";
import { useJournalSpotlight } from "./JournalSpotlight.hook";

/**
 * A document in the spotlight: opens over any table screen when the GM reveals it (or from its feed card).
 */
export function JournalSpotlight() {
  const { spotlight, name, canOpenWindow, close, openInWindow } = useJournalSpotlight();
  if (!spotlight) return null;
  return (
    <Modal
      open
      onClose={close}
      title={name}
      description={spotlight.revealed ? JOURNAL_TEXTS.revealedByGm : undefined}
      size="lg"
      footer={
        <>
          {canOpenWindow && (
            <Button
              variant="ghost"
              size="sm"
              onClick={openInWindow}
              icon={<Icon name="picture-in-picture-2" size={14} />}
            >
              {JOURNAL_TEXTS.openInWindow}
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={close} data-autofocus>
            {JOURNAL_TEXTS.close}
          </Button>
        </>
      }
    >
      <JournalReader
        key={spotlight.documentId}
        documentId={spotlight.documentId}
        initial={spotlight.document}
      />
    </Modal>
  );
}
