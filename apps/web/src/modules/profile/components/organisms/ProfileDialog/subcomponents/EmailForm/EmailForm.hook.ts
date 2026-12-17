"use client";

import { isErrorResult, type ControllerResult, type IAccountEmail } from "@magista/shared";
import { useCallback, useEffect, useId, useState, type ChangeEvent, type FormEvent } from "react";

import {
  changeEmail,
  fetchAccountEmail,
  resendEmailConfirmation,
} from "@/modules/profile/services";

import type { EmailErrors } from "./EmailForm.types";
import { emailRows, validateEmailChange } from "./EmailForm.utils";

/**
 * Email of the account: loads it when the profile opens, registers a new one (with the password) and sends the
 * confirmation link again.
 */
export function useEmailForm() {
  const formId = useId();
  const [account, setAccount] = useState<IAccountEmail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<EmailErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<"save" | "resend" | null>(null);

  const onLoaded = useCallback((result: ControllerResult<IAccountEmail>) => {
    if (isErrorResult(result)) setLoadError(result.error);
    else setAccount(result.payload);
  }, []);

  useEffect(() => {
    let current = true;
    void fetchAccountEmail().then((result) => {
      if (current) onLoaded(result);
    });
    return () => {
      current = false;
    };
  }, [onLoaded]);

  const run = async (
    action: "save" | "resend",
    request: Promise<ControllerResult<IAccountEmail>>,
  ): Promise<boolean> => {
    setPending(action);
    setServerError(null);
    setMessage("");
    const result = await request;
    setPending(null);
    if (isErrorResult(result)) {
      setServerError(result.error);
      return false;
    }
    setAccount(result.payload);
    setMessage(`${result.message}.`);
    return true;
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const found = validateEmailChange(email, password);
    setErrors(found);
    if (found.email || found.password) {
      document.getElementById(`${formId}-${found.email ? "email" : "password"}`)?.focus();
      return;
    }
    if (await run("save", changeEmail({ email, currentPassword: password }))) {
      setEmail("");
      setPassword("");
      return;
    }
    document.getElementById(`${formId}-password`)?.focus();
  };

  const rows = account ? emailRows(account) : [];

  return {
    formId,
    loading: !account && !loadError,
    loadError,
    missing: account !== null && rows.length === 0,
    rows,
    waiting: rows.some((row) => !row.confirmed),
    email,
    password,
    errors,
    serverError,
    message,
    pending,
    onEmailChange: (event: ChangeEvent<HTMLInputElement>) => {
      setEmail(event.target.value);
      setErrors((current) => ({ ...current, email: undefined }));
    },
    onPasswordChange: (event: ChangeEvent<HTMLInputElement>) => {
      setPassword(event.target.value);
      setErrors((current) => ({ ...current, password: undefined }));
    },
    onResend: () => void run("resend", resendEmailConfirmation()),
    onRetry: () => {
      setLoadError(null);
      void fetchAccountEmail().then(onLoaded);
    },
    onSubmit,
  };
}
