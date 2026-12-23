import type {
  IAccount,
  ICreateAccountInput,
  ICreatedAccount,
  IResetPassword,
} from "@magista/shared";

export type AccountField = "login" | "email" | "password";

export type AccountFieldErrors = Partial<Record<AccountField, string>>;

export interface IAccountRow {
  account: IAccount;
  isGm: boolean;
  countLabel: string;
}

/** Login and password on screen, the only time they can be read. */
export interface IShownCredentials {
  title: string;
  note: string;
  login: string;
  password: string;
}

export interface AccountsDialogProps {
  rows: IAccountRow[];
  onCreate: (
    input: ICreateAccountInput,
  ) => Promise<{ created: ICreatedAccount } | { error: string }>;
  onReset: (accountId: string) => Promise<{ reset: IResetPassword } | { error: string }>;
  onClose: () => void;
}
