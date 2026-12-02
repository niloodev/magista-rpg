-- Display version of big images and an index for the usage lookups of token images.
-- AlterTable
ALTER TABLE "media_assets" ADD COLUMN     "displayKey" TEXT;

-- CreateIndex
CREATE INDEX "arena_tokens_imageKey_idx" ON "arena_tokens"("imageKey");
