"use client";

import { isErrorResult, type IAccount } from "@magista/shared";
import { useId, useState, type FormEvent } from "react";

import { toMediaUrl } from "@/core/services/http";
import { SHOWCASE_TEXTS } from "@/modules/showcase/showcase.constants";
import { fetchShowcaseAccounts, showImage } from "@/modules/showcase/services";
import { useTableSocket } from "@/modules/table/providers";
import type { LoadStatus } from "@/shared/types";

import type { ShowcaseDialogProps } from "./ShowcaseDialog.types";

/**
 * Draft of a showcase: optional title and the audience (the whole table, or the players checked). The player
 * list loads only when the GM narrows the audience.
 */
export function useShowcaseDialog({ image, onClose }: ShowcaseDialogProps) {
  const formId = useId();
  const socket = useTableSocket();
  const [title, setTitle] = useState("");
  const [everyone, setEveryone] = useState(true);
  const [selected, setSelected] = useState<string[]>([]);
  const [accounts, setAccounts] = useState<IAccount[]>([]);
  const [accountsStatus, setAccountsStatus] = useState<LoadStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const loadAccounts = () => {
    if (accountsStatus !== "idle") return;
    setAccountsStatus("loading");
    void fetchShowcaseAccounts().then((result) => {
      if (isErrorResult(result)) {
        setAccountsStatus("error");
        setError(result.error);
        return;
      }
      setAccounts(result.payload.filter((account) => account.role === "PLAYER"));
      setAccountsStatus("ready");
    });
  };

  const toggle = (accountId: string, checked: boolean) => {
    setError(null);
    setSelected((ids) =>
      checked ? [...new Set([...ids, accountId])] : ids.filter((id) => id !== accountId),
    );
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    if (!everyone && selected.length === 0) {
      setError(SHOWCASE_TEXTS.pickPlayer);
      return;
    }
    setPending(true);
    const result = await showImage(socket, {
      assetId: image.id,
      title: title.trim(),
      accountIds: everyone ? null : selected,
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onClose();
  };

  return {
    formId,
    previewUrl: toMediaUrl(image.thumbUrl ?? image.url),
    title,
    onTitleChange: (value: string) => setTitle(value),
    everyone,
    onEveryoneChange: (value: boolean) => {
      setEveryone(value);
      setError(null);
      if (!value) loadAccounts();
    },
    players: accounts,
    selected,
    toggle,
    accountsLoading: accountsStatus === "loading" || accountsStatus === "idle",
    error,
    pending,
    submit,
  };
}
