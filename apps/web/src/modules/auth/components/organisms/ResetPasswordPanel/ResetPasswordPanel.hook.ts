"use client";

import { isErrorResult } from "@magista/shared";
import { useState, type ChangeEvent, type FormEvent } from "react";

import { useLinkToken } from "@/modules/auth/hooks";
import { resetPassword } from "@/modules/auth/services";

import type { IResetPasswordErrors } from "./ResetPasswordPanel.types";
import { validateNewPassword } from "./ResetPasswordPanel.utils";

/**
 * New password form opened by the email link: the token comes from the URL fragment and works once.
 */
export function useResetPasswordPanel() {
  const token = useLinkToken();
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<IResetPasswordErrors>({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const onNextChange = (event: ChangeEvent<HTMLInputElement>) => {
    setNext(event.target.value);
    setErrors({});
  };

  const onConfirmChange = (event: ChangeEvent<HTMLInputElement>) => {
    setConfirm(event.target.value);
    setErrors({});
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    const found = validateNewPassword(next, confirm);
    setErrors(found);
    setServerError("");
    if (found.next || found.confirm) return;
    setSubmitting(true);
    const result = await resetPassword({ token, newPassword: next });
    setSubmitting(false);
    if (isErrorResult(result)) setServerError(result.error);
    else setDone(true);
  };

  return {
    invalidLink: token === "",
    next,
    confirm,
    errors,
    serverError,
    submitting,
    done,
    onNextChange,
    onConfirmChange,
    onSubmit,
  };
}
