export type EmailField = "email" | "password";

export type EmailErrors = Partial<Record<EmailField, string>>;

export interface IEmailRow {
  address: string;
  label: string;
  confirmed: boolean;
}
