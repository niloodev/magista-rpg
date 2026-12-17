"use client";

import { AuthPanel } from "@/modules/auth/components/organisms/AuthPanel";
import { Button } from "@/shared/components/atoms";

import { CONFIRM_EMAIL_COPY, TABLE_LINK } from "./ConfirmEmailPanel.constants";
import { useConfirmEmailPanel } from "./ConfirmEmailPanel.hook";

export function ConfirmEmailPanel() {
  const { invalidLink, error, submitting, done, onConfirm } = useConfirmEmailPanel();
  if (done)
    return (
      <AuthPanel
        focusTitle
        title={CONFIRM_EMAIL_COPY.doneTitle}
        description={CONFIRM_EMAIL_COPY.doneDescription}
        link={TABLE_LINK}
      />
    );
  if (invalidLink)
    return (
      <AuthPanel
        title={CONFIRM_EMAIL_COPY.invalidTitle}
        description={CONFIRM_EMAIL_COPY.invalidDescription}
        link={TABLE_LINK}
      />
    );
  return (
    <AuthPanel
      title={CONFIRM_EMAIL_COPY.title}
      description={CONFIRM_EMAIL_COPY.description}
      link={TABLE_LINK}
    >
      {error && (
        <p role="alert" className="mb-5 text-center font-sans text-sm text-error">
          {error}
        </p>
      )}
      <Button
        shape="slant"
        block
        loading={submitting}
        loadingLabel={CONFIRM_EMAIL_COPY.submitting}
        onClick={onConfirm}
        className="py-3.5 text-xs"
      >
        {CONFIRM_EMAIL_COPY.submit}
      </Button>
    </AuthPanel>
  );
}
