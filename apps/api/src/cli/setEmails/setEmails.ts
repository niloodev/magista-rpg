import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { isErrorResult } from "@magista/shared";

import { parseEmailList } from "@/cli/cli.utils";
import { accountEmailController, type EmailAssignmentKind } from "@/core/controllers/accountEmail";
import { disconnectDatabase } from "@/core/services/database";
import { isMailConfigured, MAIL_NOT_CONFIGURED } from "@/core/services/mail";

const USAGE =
  "Uso: npm run account:emails -- <arquivo com uma linha login,e-mail por conta> [--dry-run]";

const KIND_LABELS: Record<EmailAssignmentKind, string> = {
  new: "novo",
  replace: "troca um e-mail não confirmado",
  replaceConfirmed: "ATENÇÃO: troca um e-mail já confirmado",
  resend: "mesmo e-mail, novo link",
};

async function run(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const [file, ...extra] = args.filter((arg) => arg !== "--dry-run");
  if (!file || extra.length > 0 || file.startsWith("--")) throw new Error(USAGE);
  if (!dryRun && !isMailConfigured()) throw new Error(MAIL_NOT_CONFIGURED);
  const content = await readFile(resolve(process.env.INIT_CWD ?? ".", file), "utf8");
  const result = await accountEmailController.assignEmails(parseEmailList(content), { dryRun });
  if (isErrorResult(result)) throw new Error(result.error);
  const { problems, assigned, unchanged, withoutEmail } = result.payload;
  if (problems.length > 0)
    throw new Error(`Nada foi alterado. Corrija a lista:\n  ${problems.join("\n  ")}`);
  console.log(`${result.message}.`);
  for (const { login, email, kind, sent } of assigned) {
    const status = dryRun ? "a gravar" : sent ? "link enviado" : "gravado, mas sem envio";
    console.log(`  + ${login}  ->  ${email} (${KIND_LABELS[kind]}; ${status})`);
  }
  for (const login of unchanged) console.log(`  = ${login}: sem mudança`);
  if (withoutEmail.length > 0) console.warn(`Ainda sem e-mail: ${withoutEmail.join(" · ")}`);
  if (!dryRun && assigned.some(({ sent }) => !sent)) {
    console.error(
      "Alguns links não saíram: rode de novo a mesma lista depois de resolver o envio.",
    );
    process.exitCode = 1;
  }
}

run()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => void disconnectDatabase());
