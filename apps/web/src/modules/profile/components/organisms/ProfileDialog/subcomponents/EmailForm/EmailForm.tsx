"use client";

import { EMAIL_MAX_LENGTH } from "@magista/shared";

import { Button, Icon, Input, Skeleton, Text } from "@/shared/components/atoms";
import { FormField, PasswordField, SkeletonRegion } from "@/shared/components/molecules";

import { EMAIL_FORM_COPY } from "./EmailForm.constants";
import { useEmailForm } from "./EmailForm.hook";

export function EmailForm() {
  const {
    formId,
    loading,
    loadError,
    missing,
    rows,
    waiting,
    email,
    password,
    errors,
    serverError,
    message,
    pending,
    onEmailChange,
    onPasswordChange,
    onResend,
    onRetry,
    onSubmit,
  } = useEmailForm();
  return (
    <form noValidate onSubmit={onSubmit} aria-labelledby={`${formId}-title`} className="grid gap-4">
      <h3
        id={`${formId}-title`}
        className="font-serif text-sm tracking-[0.15em] text-accent-text uppercase"
      >
        {EMAIL_FORM_COPY.title}
      </h3>
      {loading && (
        <SkeletonRegion label={EMAIL_FORM_COPY.loading} className="font-sans text-[15px]">
          <p>
            <Skeleton shape="text" className="w-48" />
          </p>
          <p className="text-[13px]">
            <Skeleton shape="text" className="w-24" />
          </p>
        </SkeletonRegion>
      )}
      {loadError && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="font-sans text-[15px] text-error">
            {loadError}
          </p>
          <Button variant="secondary" size="sm" onClick={onRetry}>
            {EMAIL_FORM_COPY.retry}
          </Button>
        </div>
      )}
      {missing && <Text>{EMAIL_FORM_COPY.missing}</Text>}
      {rows.length > 0 && (
        <ul className="grid gap-2 font-sans text-[15px]">
          {rows.map(({ address, label, confirmed }) => (
            <li key={address} className="min-w-0">
              <p className="break-words text-foreground">{address}</p>
              <p className={`text-[13px] ${confirmed ? "text-teal-300" : "text-gold-300"}`}>
                {label}
              </p>
            </li>
          ))}
        </ul>
      )}
      {waiting && (
        <div className="grid justify-items-start gap-3">
          <Text>{EMAIL_FORM_COPY.confirmHint}</Text>
          <Button
            variant="secondary"
            size="sm"
            loading={pending === "resend"}
            disabled={pending !== null}
            onClick={onResend}
            icon={<Icon name="send" size={14} />}
          >
            {EMAIL_FORM_COPY.resend}
          </Button>
        </div>
      )}
      <FormField id={`${formId}-email`} label={EMAIL_FORM_COPY.email} error={errors.email}>
        <Input
          id={`${formId}-email`}
          type="email"
          autoComplete="email"
          maxLength={EMAIL_MAX_LENGTH}
          value={email}
          invalid={Boolean(errors.email)}
          onChange={onEmailChange}
        />
      </FormField>
      <FormField id={`${formId}-password`} label={EMAIL_FORM_COPY.password} error={errors.password}>
        <PasswordField
          id={`${formId}-password`}
          autoComplete="current-password"
          value={password}
          invalid={Boolean(errors.password)}
          onChange={onPasswordChange}
        />
      </FormField>
      {serverError && (
        <p role="alert" className="font-sans text-[15px] text-error">
          {serverError}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          variant="primary"
          size="sm"
          loading={pending === "save"}
          disabled={pending !== null}
          icon={<Icon name="check" size={14} />}
        >
          {EMAIL_FORM_COPY.submit}
        </Button>
        <p role="status" className="font-sans text-[15px] text-teal-300">
          {message}
        </p>
      </div>
    </form>
  );
}
