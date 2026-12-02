import { imageAssets } from "@/core/controllers/mediaAsset";
import { disconnectDatabase } from "@/core/services/database";
import { ensureBucket } from "@/core/services/media";

async function run(): Promise<void> {
  await ensureBucket();
  const { moved, failed } = await imageAssets.adoptLegacy((line) => console.log(line));
  console.log(`\n${moved} imagens movidas para a biblioteca, ${failed} com falha.`);
  const displays = await imageAssets.backfillDisplays((line) => console.log(line));
  console.log(`${displays.made} versões de exibição criadas, ${displays.failed} com falha.`);
  if (failed > 0 || displays.failed > 0) process.exitCode = 1;
}

run()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => void disconnectDatabase());
