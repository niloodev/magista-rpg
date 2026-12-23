"use client";

import type { ICreatedAccount } from "@magista/shared";
import { useEffect, useId, useState, type FormEvent } from "react";

import { COPY_FEEDBACK_MS } from "./AccountsDialog.constants";
import type { AccountFieldErrors, AccountsDialogProps } from "./AccountsDialog.types";
import { firstInvalidAccountField, validateNewAccount } from "./AccountsDialog.utils";

/**
 * New account form plus the one-time display of the created credentials (with copy to clipboard). The modal stays
 * locked while the password shows: it cannot be read again.
 */
export function useAccountsDialog({ onCreate }: Pick<AccountsDialogProps, "onCreate">) {
  const formId = useId();
  const [login, setLogin] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<AccountFieldErrors>({});
  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<ICreatedAccount | null>(null);
  const [copied, setCopied] = useState(false);
  const copyId = `${formId}-copy`;

  useEffect(() => {
    if (created) document.getElementById(copyId)?.focus();
  }, [created, copyId]);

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
    setCreated(result.created);
    setLogin("");
    setEmail("");
    setPassword("");
    setError(null);
  };

  const copyCredentials = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(
        `Login: ${created.account.login}\nSenha: ${created.password}`,
      );
      setCopied(true);
    } catch {
      setCopied(false);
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
    created,
    locked: pending || created !== null,
    hasDraft: Boolean(login || email || password),
    copyId,
    copied,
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
    dismissCreated: () => setCreated(null),
  };
}
