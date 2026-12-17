"use client";

import { isErrorResult } from "@magista/shared";
import { useState } from "react";

import { useLinkToken } from "@/modules/auth/hooks";
import { confirmEmail } from "@/modules/auth/services";

/**
 * Confirms the email only on a click: mail scanners that open links on their own must not use the token.
 */
export function useConfirmEmailPanel() {
  const token = useLinkToken();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const onConfirm = async () => {
    if (!token) return;
    setError("");
    setSubmitting(true);
    const result = await confirmEmail({ token });
    setSubmitting(false);
    if (isErrorResult(result)) setError(result.error);
    else setDone(true);
  };

  return { invalidLink: token === "", error, submitting, done, onConfirm };
}
