"use client";

import { forgotPasswordInputSchema, isErrorResult } from "@magista/shared";
import { useState, type ChangeEvent, type FormEvent } from "react";

import { forgotPassword } from "@/modules/auth/services";

import { FORGOT_PASSWORD_COPY } from "./ForgotPasswordPanel.constants";

/**
 * Asks for the reset link and then shows the neutral answer of the API, which never tells if the email exists.
 */
export function useForgotPasswordPanel() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  const onEmailChange = (event: ChangeEvent<HTMLInputElement>) => {
    setEmail(event.target.value);
    setError("");
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = forgotPasswordInputSchema.safeParse({ email });
    if (!parsed.success) {
      setError(FORGOT_PASSWORD_COPY.invalidEmail);
      return;
    }
    setError("");
    setSubmitting(true);
    const result = await forgotPassword(parsed.data);
    setSubmitting(false);
    if (isErrorResult(result)) setError(result.error);
    else setSentMessage(result.message);
  };

  return { email, error, submitting, sentMessage, onEmailChange, onSubmit };
}
