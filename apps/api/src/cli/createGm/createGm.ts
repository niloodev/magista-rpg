import { isErrorResult } from "@magista/shared";

import { accountController } from "@/core/controllers/account";
import { disconnectDatabase } from "@/core/services/database";

const USAGE = 'Uso: npm run account:create-gm -- "<login>" "<e-mail>" [senha]';

async function run(): Promise<void> {
  const [login, email, password] = process.argv.slice(2);
  if (!login || !email) throw new Error(USAGE);
  const result = await accountController.createGm({ login, email, password });
  if (isErrorResult(result)) throw new Error(result.error);
  console.log(`${result.payload.account.login} (Mestre)  ->  ${result.payload.password}`);
  console.log(
    result.payload.confirmationSent
      ? `Link de confirmação enviado para ${email}.`
      : "O link de confirmação não saiu: peça outro no Perfil depois de configurar o e-mail.",
  );
}

run()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => void disconnectDatabase());
