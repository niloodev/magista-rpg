"use client";

import { ACCOUNT_LOGIN_MAX_LENGTH, EMAIL_MAX_LENGTH } from "@magista/shared";

import { Button, Icon, Input } from "@/shared/components/atoms";
import {
  ConfirmDialog,
  FormField,
  IconButton,
  Modal,
  Notice,
  PasswordField,
} from "@/shared/components/molecules";

import { CREDENTIAL_TEXTS, RESET_TEXTS } from "./AccountsDialog.constants";
import { useAccountsDialog } from "./AccountsDialog.hook";
import type { AccountsDialogProps } from "./AccountsDialog.types";

export function AccountsDialog({ rows, onCreate, onReset, onClose }: AccountsDialogProps) {
  const {
    formId,
    login,
    email,
    password,
    error,
    fieldErrors,
    pending,
    shown,
    resetting,
    resetError,
    askReset,
    cancelReset,
    confirmReset,
    locked,
    hasDraft,
    copyId,
    copied,
    copyFailed,
    onLoginChange,
    onEmailChange,
    onPasswordChange,
    submit,
    copyCredentials,
    dismissShown,
  } = useAccountsDialog({ onCreate, onReset });
  return (
    <Modal
      open
      keepsDraft={hasDraft}
      locked={locked}
      onClose={onClose}
      title="Contas de jogador"
      description="Crie contas e depois libere fichas para elas pelo menu de cada ficha."
      size="md"
      footer={
        <Button variant="ghost" size="sm" onClick={onClose} disabled={locked}>
          Fechar
        </Button>
      }
    >
      <div className="grid gap-6">
        {shown && (
          <section
            aria-labelledby={`${formId}-created`}
            className="grid gap-3 border border-teal-500/50 bg-teal-900/30 p-4"
          >
            <h3 id={`${formId}-created`} className="font-serif text-base text-foreground">
              {shown.title}
            </h3>
            <p className="font-sans text-sm text-muted-strong">
              Anote ou copie a senha agora: ela não será mostrada de novo.
            </p>
            <p className="font-sans text-sm text-muted-strong">{shown.note}</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-sans text-sm">
              <dt className="text-muted-strong">Login</dt>
              <dd className="text-foreground">{shown.login}</dd>
              <dt className="text-muted-strong">Senha</dt>
              <dd className="font-mono text-base tracking-wider text-foreground">
                {shown.password}
              </dd>
            </dl>
            {copyFailed && <Notice>{CREDENTIAL_TEXTS.copyFailed}</Notice>}
            <div className="flex flex-wrap gap-2">
              <Button
                id={copyId}
                variant="secondary"
                size="sm"
                onClick={copyCredentials}
                icon={<Icon name={copied ? "check" : "copy"} size={14} />}
              >
                {copied ? "Copiado" : "Copiar login e senha"}
              </Button>
              <Button variant="ghost" size="sm" onClick={dismissShown}>
                Ok, anotei
              </Button>
            </div>
          </section>
        )}
        <form
          id={formId}
          noValidate
          onSubmit={submit}
          className="grid gap-4 border border-white/10 bg-black/30 p-4"
        >
          <h3 className="font-serif text-base text-foreground">Nova conta</h3>
          <FormField id={`${formId}-login`} label="Login" error={fieldErrors.login}>
            <Input
              id={`${formId}-login`}
              value={login}
              maxLength={ACCOUNT_LOGIN_MAX_LENGTH}
              autoComplete="off"
              invalid={Boolean(fieldErrors.login)}
              onChange={(event) => onLoginChange(event.target.value)}
            />
          </FormField>
          <FormField
            id={`${formId}-email`}
            label="E-mail"
            error={fieldErrors.email}
            hint="O jogador confirma pelo link que enviamos e depois pode recuperar a senha sozinho."
          >
            <Input
              id={`${formId}-email`}
              type="email"
              value={email}
              maxLength={EMAIL_MAX_LENGTH}
              autoComplete="off"
              invalid={Boolean(fieldErrors.email)}
              onChange={(event) => onEmailChange(event.target.value)}
            />
          </FormField>
          <FormField
            id={`${formId}-password`}
            label="Senha (opcional)"
            error={fieldErrors.password}
            hint="Deixe em branco para gerar uma senha segura. Mínimo de 10 caracteres."
          >
            <PasswordField
              id={`${formId}-password`}
              value={password}
              autoComplete="new-password"
              invalid={Boolean(fieldErrors.password)}
              onChange={(event) => onPasswordChange(event.target.value)}
            />
          </FormField>
          {error && (
            <p role="alert" className="font-sans text-[15px] text-error">
              {error}
            </p>
          )}
          <div>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={pending}
              icon={<Icon name="user-plus" size={14} />}
            >
              Criar conta
            </Button>
          </div>
        </form>
        <section aria-labelledby={`${formId}-list`} className="grid gap-2">
          <h3 id={`${formId}-list`} className="font-serif text-base text-foreground">
            Contas existentes
          </h3>
          {resetError && (
            <p role="alert" className="font-sans text-[15px] text-error">
              {resetError}
            </p>
          )}
          <ul className="grid gap-1">
            {rows.map(({ account, isGm, countLabel }) => (
              <li
                key={account.id}
                className="flex min-h-11 items-center justify-between gap-3 border border-white/5 bg-black/30 px-3"
              >
                <span className="flex items-center gap-2 font-sans text-sm text-foreground">
                  <Icon
                    name={isGm ? "crown" : "users"}
                    size={14}
                    aria-hidden="true"
                    className={isGm ? "text-gold-300" : "text-teal-400"}
                  />
                  {account.login}
                </span>
                <span className="flex items-center gap-1">
                  <span className="font-sans text-xs text-muted-strong">{countLabel}</span>
                  {!isGm && (
                    <IconButton
                      icon="key-round"
                      iconSize={16}
                      label={RESET_TEXTS.action(account.login)}
                      disabled={locked}
                      onClick={() => askReset(account)}
                      className="flex size-9 shrink-0 cursor-pointer items-center justify-center text-muted-strong transition-colors not-disabled:hover:text-foreground disabled:opacity-40"
                    />
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <ConfirmDialog
        open={resetting !== null}
        title={RESET_TEXTS.title(resetting?.login ?? "")}
        message={RESET_TEXTS.message}
        confirmLabel={RESET_TEXTS.confirm}
        icon="key-round"
        onConfirm={confirmReset}
        onCancel={cancelReset}
      />
    </Modal>
  );
}
