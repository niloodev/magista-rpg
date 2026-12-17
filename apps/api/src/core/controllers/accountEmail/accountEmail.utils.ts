import { emailSchema } from "@magista/shared";

import { toLoginKey, type IAccountContact } from "@/core/models/account";

import type {
  EmailAssignmentKind,
  IEmailAssignment,
  IEmailAssignmentPlan,
} from "./accountEmail.types";

/**
 * Link of an email: the token goes in the fragment, which browsers never send to servers or in the referrer.
 */
export function accountLink(origin: string, path: string, token: string): string {
  return `${new URL(path, origin).toString()}#token=${token}`;
}

function assignmentKind(contact: IAccountContact, email: string): EmailAssignmentKind {
  if (!contact.email) return "new";
  if (contact.email === email) return "resend";
  return contact.verified ? "replaceConfirmed" : "replace";
}

/**
 * Checks a whole login/email list against the accounts before anything is saved: unknown or repeated logins,
 * malformed or repeated emails and emails that belong to another account are problems. An email
 * already on the account but not confirmed gets a new link, so running the list again recovers failed sends.
 */
export function planEmailAssignments(
  contacts: IAccountContact[],
  entries: IEmailAssignment[],
): IEmailAssignmentPlan {
  const byLogin = new Map(contacts.map((contact) => [toLoginKey(contact.account.login), contact]));
  const emailOwners = new Map(
    contacts.flatMap((contact) => (contact.email ? [[contact.email, contact.account.id]] : [])),
  );
  const problems: string[] = [];
  const changes: IEmailAssignmentPlan["changes"] = [];
  const unchanged: string[] = [];
  const seenAccounts = new Set<string>();
  const seenEmails = new Set<string>();
  for (const entry of entries) {
    const contact = byLogin.get(toLoginKey(entry.login));
    const email = emailSchema.safeParse(entry.email);
    if (!contact) problems.push(`"${entry.login}": conta não encontrada.`);
    if (!email.success) problems.push(`"${entry.login}": e-mail inválido (${entry.email}).`);
    if (!contact || !email.success) continue;
    const owner = emailOwners.get(email.data);
    if (seenAccounts.has(contact.account.id))
      problems.push(`"${entry.login}": login repetido na lista.`);
    else if (seenEmails.has(email.data))
      problems.push(`"${entry.login}": e-mail repetido na lista (${email.data}).`);
    else if (owner && owner !== contact.account.id)
      problems.push(`"${entry.login}": e-mail já usado por outra conta (${email.data}).`);
    else if (contact.verified && contact.email === email.data)
      unchanged.push(contact.account.login);
    else changes.push({ contact, email: email.data, kind: assignmentKind(contact, email.data) });
    seenAccounts.add(contact.account.id);
    seenEmails.add(email.data);
  }
  const withoutEmail = contacts
    .filter((contact) => !contact.email && !seenAccounts.has(contact.account.id))
    .map((contact) => contact.account.login);
  return { problems, changes, unchanged, withoutEmail };
}
