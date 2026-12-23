"use client";

import type { IAccount } from "@magista/shared";
import { useEffect, useId, useState, type FormEvent } from "react";

import { COPY_FEEDBACK_MS, CREDENTIAL_TEXTS } from "./AccountsDialog.constants";
import type {
  AccountFieldErrors,
  AccountsDialogProps,
  IShownCredentials,
} from "./AccountsDialog.types";
import { firstInvalidAccountField, validateNewAccount } from "./AccountsDialog.utils";

/**
 * New account form, a new password for a player and the one-time display of either (with copy to clipboard). The modal stays
 * locked while the password shows: it cannot be read again.
 */
export function useAccountsDialog({
  onCreate,
  onReset,
}: Pick<AccountsDialogProps, "onCreate" | "onReset">) {
  const formId = useId();
  const [login, setLogin] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<AccountFieldErrors>({});
  const [pending, setPending] = useState(false);
  const [shown, setShown] = useState<IShownCredentials | null>(null);
  const [resetting, setResetting] = useState<IAccount | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const copyId = `${formId}-copy`;

  useEffect(() => {
    if (shown) document.getElementById(copyId)?.focus();
  }, [shown, copyId]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const input = {
      login: login.trim(),
      email: email.trim(),
      password: password || undefined,
    };
    const found = validateNewAccount(input);
    const invalid = firstInvalidAccountField(found);
    setFieldErrors(found);
    setError(null);
    if (invalid) {
      document.getElementById(`${formId}-${invalid}`)?.focus();
      return;
    }
    setPending(true);
    const result = await onCreate(input);
    setPending(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    const { account, password: newPassword, confirmationSent } = result.created;
    setShown({
      title: CREDENTIAL_TEXTS.created,
      note: confirmationSent
        ? CREDENTIAL_TEXTS.confirmationSent
        : CREDENTIAL_TEXTS.confirmationFailed,
      login: account.login,
      password: newPassword,
    });
    setLogin("");
    setEmail("");
    setPassword("");
    setError(null);
  };

  const confirmReset = async () => {
    if (!resetting) return;
    setResetError(null);
    const result = await onReset(resetting.id);
    setResetting(null);
    if ("error" in result) {
      setResetError(result.error);
      return;
    }
    setShown({
      title: CREDENTIAL_TEXTS.reset,
      note: CREDENTIAL_TEXTS.resetNote,
      ...result.reset,
    });
  };

  const copyCredentials = async () => {
    if (!shown) return;
    try {
      await navigator.clipboard.writeText(`Login: ${shown.login}\nSenha: ${shown.password}`);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  };

  return {
    formId,
    login,
    email,
    password,
    error,
    fieldErrors,
    pending,
    shown,
    resetting,
    resetError,
    askReset: setResetting,
    cancelReset: () => setResetting(null),
    confirmReset,
    locked: pending || shown !== null,
    hasDraft: Boolean(login || email || password),
    copyId,
    copied,
    copyFailed,
    onLoginChange: (value: string) => {
      setLogin(value);
      setError(null);
      setFieldErrors((current) => ({ ...current, login: undefined }));
    },
    onEmailChange: (value: string) => {
      setEmail(value);
      setError(null);
      setFieldErrors((current) => ({ ...current, email: undefined }));
    },
    onPasswordChange: (value: string) => {
      setPassword(value);
      setError(null);
      setFieldErrors((current) => ({ ...current, password: undefined }));
    },
    submit,
    copyCredentials,
    dismissShown: () => {
      setShown(null);
      setCopyFailed(false);
    },
  };
}
