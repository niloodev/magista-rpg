"use client";

import { ACCOUNT_LOGIN_MAX_LENGTH, EMAIL_MAX_LENGTH } from "@magista/shared";

import { Button, Icon, Input } from "@/shared/components/atoms";
import { FormField, Modal, PasswordField } from "@/shared/components/molecules";

import { useAccountsDialog } from "./AccountsDialog.hook";
import type { AccountsDialogProps } from "./AccountsDialog.types";

export function AccountsDialog({ rows, onCreate, onClose }: AccountsDialogProps) {
  const {
    formId,
    login,
    email,
    password,
    error,
    fieldErrors,
    pending,
    created,
    locked,
    hasDraft,
    copyId,
    copied,
    onLoginChange,
    onEmailChange,
    onPasswordChange,
    submit,
    copyCredentials,
    dismissCreated,
  } = useAccountsDialog({ onCreate });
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
        {created && (
          <section
            aria-labelledby={`${formId}-created`}
            className="grid gap-3 border border-teal-500/50 bg-teal-900/30 p-4"
          >
            <h3 id={`${formId}-created`} className="font-serif text-base text-foreground">
              Conta criada
            </h3>
            <p className="font-sans text-sm text-muted-strong">
              Anote ou copie a senha agora: ela não será mostrada de novo.
            </p>
            <p className="font-sans text-sm text-muted-strong">
              {created.confirmationSent
                ? "O link para confirmar o e-mail já foi enviado ao jogador."
                : "O link de confirmação não saiu. O jogador pode pedir outro no Perfil quando o envio voltar."}
            </p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-sans text-sm">
              <dt className="text-muted-strong">Login</dt>
              <dd className="text-foreground">{created.account.login}</dd>
              <dt className="text-muted-strong">Senha</dt>
              <dd className="font-mono text-base tracking-wider text-foreground">
                {created.password}
              </dd>
            </dl>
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
              <Button variant="ghost" size="sm" onClick={dismissCreated}>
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
                <span className="font-sans text-xs text-muted-strong">{countLabel}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Modal>
  );
}
