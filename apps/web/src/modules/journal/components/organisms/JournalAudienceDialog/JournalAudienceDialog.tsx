"use client";

import { JOURNAL_ACCOUNT_SKELETON_ROWS, JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import { Button, Checkbox, Icon } from "@/shared/components/atoms";
import { AccountChecklist, Modal } from "@/shared/components/molecules";

import { useJournalAudienceDialog } from "./JournalAudienceDialog.hook";
import type { JournalAudienceDialogProps } from "./JournalAudienceDialog.types";

/**
 * GM dialog to choose who sees a document ("Quem vê") or who it is revealed to ("Revelar"): every player, or
 * the players checked. Revealing also grants access.
 */
export function JournalAudienceDialog(props: JournalAudienceDialogProps) {
  const {
    formId,
    reveal,
    everyone,
    onEveryoneChange,
    players,
    selected,
    toggle,
    accountsLoading,
    error,
    pending,
    submit,
  } = useJournalAudienceDialog(props);
  return (
    <Modal
      open
      onClose={props.onClose}
      title={
        reveal
          ? JOURNAL_TEXTS.revealTitle(props.document.name)
          : JOURNAL_TEXTS.accessTitle(props.document.name)
      }
      description={reveal ? JOURNAL_TEXTS.revealDescription : JOURNAL_TEXTS.accessDescription}
      size="md"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={props.onClose}>
            {JOURNAL_TEXTS.cancel}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            size="sm"
            loading={pending}
            icon={<Icon name={reveal ? "presentation" : "check"} size={14} />}
          >
            {reveal ? JOURNAL_TEXTS.reveal : JOURNAL_TEXTS.saveAccess}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="grid gap-4">
        <div className="grid gap-3 bg-black/30 p-4">
          <Checkbox
            checked={everyone}
            onCheckedChange={onEveryoneChange}
            tone="teal"
            label={reveal ? JOURNAL_TEXTS.revealTable : JOURNAL_TEXTS.everyone}
          />
          {!reveal && (
            <p className="font-sans text-xs text-muted-strong">{JOURNAL_TEXTS.everyoneHint}</p>
          )}
          {!everyone && (
            <AccountChecklist
              accounts={players}
              selected={selected}
              onToggle={toggle}
              legend={JOURNAL_TEXTS.players}
              emptyLabel={JOURNAL_TEXTS.noPlayers}
              loadingRows={accountsLoading ? JOURNAL_ACCOUNT_SKELETON_ROWS : undefined}
            />
          )}
        </div>
        {reveal && (
          <p className="flex items-start gap-2 font-sans text-sm text-teal-300">
            <Icon name="key-round" size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            {JOURNAL_TEXTS.revealGrant}
          </p>
        )}
        {error && (
          <p role="alert" className="font-sans text-sm text-error">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
