"use client";

import { AuthPanel } from "@/modules/auth/components/organisms/AuthPanel";
import { Button, Input, Text } from "@/shared/components/atoms";
import { FormField } from "@/shared/components/molecules";

import { FORGOT_PASSWORD_COPY } from "./ForgotPasswordPanel.constants";
import { useForgotPasswordPanel } from "./ForgotPasswordPanel.hook";

export function ForgotPasswordPanel() {
  const { email, error, submitting, sentMessage, onEmailChange, onSubmit } =
    useForgotPasswordPanel();
  if (sentMessage)
    return (
      <AuthPanel focusTitle title={FORGOT_PASSWORD_COPY.sentTitle} description={sentMessage}>
        <Text className="text-center">{FORGOT_PASSWORD_COPY.sentHelp}</Text>
      </AuthPanel>
    );
  return (
    <AuthPanel title={FORGOT_PASSWORD_COPY.title} description={FORGOT_PASSWORD_COPY.description}>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormField
          id="forgot-email"
          label={FORGOT_PASSWORD_COPY.email}
          variant="login"
          error={error || undefined}
        >
          <Input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={onEmailChange}
            placeholder={FORGOT_PASSWORD_COPY.emailPlaceholder}
            invalid={Boolean(error)}
          />
        </FormField>
        <Button
          type="submit"
          shape="slant"
          block
          loading={submitting}
          loadingLabel={FORGOT_PASSWORD_COPY.submitting}
          className="py-3.5 text-xs"
        >
          {FORGOT_PASSWORD_COPY.submit}
        </Button>
      </form>
    </AuthPanel>
  );
}
