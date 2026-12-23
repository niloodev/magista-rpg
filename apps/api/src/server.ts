import { createServer } from "node:http";

import { createApp } from "@/app";
import { disconnectDatabase } from "@/core/services/database";
import { getEnv } from "@/core/services/env";
import { isMailConfigured } from "@/core/services/mail";
import { ensureBucket } from "@/core/services/media";
import { createRealtime } from "@/realtime";

const env = getEnv();
const httpServer = createServer(createApp());
const io = createRealtime(httpServer);

if (!isMailConfigured())
  console.warn(
    "E-mail desligado (sem SMTP_HOST): confirmação e recuperação de senha não funcionam.",
  );

void ensureBucket()
  .catch((error: unknown) => {
    console.error("Storage de imagens indisponível (rode npm run db:up):", error);
  })
  .finally(() => {
    httpServer.listen(env.PORT, () => {
      console.log(`Magista API ouvindo em http://localhost:${env.PORT}`);
    });
  });

async function shutdown(): Promise<void> {
  await io.close();
  await disconnectDatabase();
  process.exit(0);
}

process.on("unhandledRejection", (reason) => console.error("unhandled rejection:", reason));
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
