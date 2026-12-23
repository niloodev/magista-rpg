"use client";

import Image from "next/image";
import Link from "next/link";

import { FORGOT_PASSWORD_PATH } from "@/modules/auth/auth.constants";
import { Button, Divider, Input, Text } from "@/shared/components/atoms";
import { FormField, Panel, PasswordField } from "@/shared/components/molecules";

import { LOGIN_COPY, LOGIN_ERROR_ID } from "./LoginPanel.constants";
import { useLoginPanel } from "./LoginPanel.hook";
import { QuickLogin } from "./subcomponents";

export function LoginPanel() {
  const {
    character,
    password,
    error,
    submitting,
    quickLoginEnabled,
    onCharacterChange,
    onPasswordChange,
    onSubmit,
    onQuickGm,
    onQuickPlayer,
  } = useLoginPanel();

  return (
    <Panel variant="glass" brackets className="w-full">
      <div className="relative z-10 px-9 pt-10 pb-8">
        <h1 className="sr-only">Magista: acesso à ficha do jogador</h1>
        <div className="-mt-2 flex justify-center">
          <Image
            src="/logo.webp"
            alt="Magista"
            width={220}
            height={220}
            priority
            className="animate-title-pulse h-[220px] w-[220px] object-contain select-none"
          />
        </div>

        <Divider label={LOGIN_COPY.ornament} className="mt-1 mb-7" />

        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <FormField id="login-character" label={LOGIN_COPY.characterLabel} variant="login">
            <Input
              id="login-character"
              name="login"
              autoComplete="username"
              value={character}
              onChange={onCharacterChange}
              placeholder={LOGIN_COPY.characterPlaceholder}
              invalid={Boolean(error)}
              aria-describedby={error ? LOGIN_ERROR_ID : undefined}
            />
          </FormField>

          <FormField id="login-password" label={LOGIN_COPY.passwordLabel} variant="login">
            <PasswordField
              id="login-password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={onPasswordChange}
              placeholder={LOGIN_COPY.passwordPlaceholder}
              invalid={Boolean(error)}
              aria-describedby={error ? LOGIN_ERROR_ID : undefined}
            />
          </FormField>

          {error && (
            <p
              id={LOGIN_ERROR_ID}
              role="alert"
              className="text-center font-sans text-xs tracking-[0.04em] text-error"
            >
              {error}
            </p>
          )}

          <Button
            type="submit"
            shape="slant"
            block
            loading={submitting}
            loadingLabel={LOGIN_COPY.submitting}
            className="mt-1 py-3.5 text-xs"
          >
            {LOGIN_COPY.submit}
          </Button>
        </form>

        <div className="mt-3 flex justify-center">
          <Link
            href={FORGOT_PASSWORD_PATH}
            className="inline-flex min-h-11 items-center font-sans text-sm text-accent-text underline-offset-4 hover:underline"
          >
            {LOGIN_COPY.forgotPassword}
          </Link>
        </div>

        {quickLoginEnabled && (
          <QuickLogin disabled={submitting} onGm={onQuickGm} onPlayer={onQuickPlayer} />
        )}

        <Text variant="hint" className="mt-4 text-center">
          {LOGIN_COPY.footer[0]}
          <br />
          {LOGIN_COPY.footer[1]}
        </Text>
      </div>
    </Panel>
  );
}
