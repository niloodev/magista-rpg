"use client";

import { LOGIN_PATH } from "@/modules/auth/auth.constants";
import { AuthPanel } from "@/modules/auth/components/organisms/AuthPanel";
import { Button } from "@/shared/components/atoms";
import { FormField, PasswordField } from "@/shared/components/molecules";

import { NEW_LINK, RESET_PASSWORD_COPY } from "./ResetPasswordPanel.constants";
import { useResetPasswordPanel } from "./ResetPasswordPanel.hook";

export function ResetPasswordPanel() {
  const {
    invalidLink,
    next,
    confirm,
    errors,
    serverError,
    submitting,
    done,
    onNextChange,
    onConfirmChange,
    onSubmit,
  } = useResetPasswordPanel();
  if (done)
    return (
      <AuthPanel
        focusTitle
        title={RESET_PASSWORD_COPY.doneTitle}
        description={RESET_PASSWORD_COPY.doneDescription}
        link={{ href: LOGIN_PATH, label: RESET_PASSWORD_COPY.doneLink }}
      />
    );
  if (invalidLink)
    return (
      <AuthPanel
        title={RESET_PASSWORD_COPY.invalidTitle}
        description={RESET_PASSWORD_COPY.invalidDescription}
        link={NEW_LINK}
      />
    );
  return (
    <AuthPanel
      title={RESET_PASSWORD_COPY.title}
      description={RESET_PASSWORD_COPY.description}
      link={NEW_LINK}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormField
          id="reset-password"
          label={RESET_PASSWORD_COPY.next}
          variant="login"
          hint={RESET_PASSWORD_COPY.hint}
          error={errors.next}
        >
          <PasswordField
            id="reset-password"
            name="password"
            autoComplete="new-password"
            value={next}
            onChange={onNextChange}
            invalid={Boolean(errors.next)}
          />
        </FormField>
        <FormField
          id="reset-confirm"
          label={RESET_PASSWORD_COPY.confirm}
          variant="login"
          error={errors.confirm}
        >
          <PasswordField
            id="reset-confirm"
            name="password-confirm"
            autoComplete="new-password"
            value={confirm}
            onChange={onConfirmChange}
            invalid={Boolean(errors.confirm)}
          />
        </FormField>
        {serverError && (
          <p role="alert" className="text-center font-sans text-sm text-error">
            {serverError}
          </p>
        )}
        <Button
          type="submit"
          shape="slant"
          block
          loading={submitting}
          loadingLabel={RESET_PASSWORD_COPY.submitting}
          className="py-3.5 text-xs"
        >
          {RESET_PASSWORD_COPY.submit}
        </Button>
      </form>
    </AuthPanel>
  );
}
