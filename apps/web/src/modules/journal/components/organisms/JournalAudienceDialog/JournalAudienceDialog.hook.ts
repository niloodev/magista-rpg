"use client";

import { isErrorResult, type IAccount } from "@magista/shared";
import { useEffect, useId, useState, type FormEvent } from "react";

import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import {
  fetchJournalAccounts,
  revealJournalDocument,
  setJournalAccess,
} from "@/modules/journal/services";
import { useTableSocket } from "@/modules/table/providers";
import type { LoadStatus } from "@/shared/types";

import type { JournalAudienceDialogProps } from "./JournalAudienceDialog.types";

/**
 * Who sees a document (every player, or the accounts checked), to save as its access or to reveal it to. The
 * access form starts from the saved access; a reveal starts with the whole table.
 */
export function useJournalAudienceDialog({
  mode,
  document,
  onClose,
  onRevealed,
}: JournalAudienceDialogProps) {
  const formId = useId();
  const socket = useTableSocket();
  const reveal = mode === "reveal";
  const [everyone, setEveryone] = useState(reveal || Boolean(document.sharedWithAll));
  const [selected, setSelected] = useState<string[]>(reveal ? [] : (document.accountIds ?? []));
  const [accounts, setAccounts] = useState<IAccount[]>([]);
  const [accountsStatus, setAccountsStatus] = useState<LoadStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchJournalAccounts().then((result) => {
      if (!active) return;
      if (isErrorResult(result)) {
        setAccountsStatus("error");
        setError(result.error);
        return;
      }
      setAccounts(result.payload.filter((account) => account.role === "PLAYER"));
      setAccountsStatus("ready");
    });
    return () => {
      active = false;
    };
  }, []);

  const toggle = (accountId: string, checked: boolean) => {
    setError(null);
    setSelected((ids) =>
      checked ? [...new Set([...ids, accountId])] : ids.filter((id) => id !== accountId),
    );
  };

  const send = async (): Promise<string | null> => {
    if (!reveal) {
      const result = await setJournalAccess(document.id, { all: everyone, accountIds: selected });
      return isErrorResult(result) ? result.error : null;
    }
    const result = await revealJournalDocument(socket, {
      documentId: document.id,
      accountIds: everyone ? null : selected,
    });
    return result.ok ? null : result.error;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    if (reveal && !everyone && selected.length === 0) {
      setError(JOURNAL_TEXTS.pickPlayer);
      return;
    }
    setPending(true);
    const failure = await send();
    setPending(false);
    if (failure) {
      setError(failure);
      return;
    }
    if (reveal) onRevealed?.();
    onClose();
  };

  return {
    formId,
    reveal,
    everyone,
    onEveryoneChange: (value: boolean) => {
      setEveryone(value);
      setError(null);
    },
    players: accounts,
    selected,
    toggle,
    accountsLoading: accountsStatus === "loading",
    error,
    pending,
    submit,
  };
}
