-- Image library: folders, a name and a manual position for every stored image.
-- CreateTable
CREATE TABLE "media_folders" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" UUID,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "media_folders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "media_folders_parentId_idx" ON "media_folders"("parentId");

-- AddForeignKey
ALTER TABLE "media_folders" ADD CONSTRAINT "media_folders_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "media_folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "media_assets" ADD COLUMN     "folderId" UUID,
ADD COLUMN     "name" TEXT NOT NULL DEFAULT 'Imagem',
ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "media_assets_folderId_idx" ON "media_assets"("folderId");

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "media_folders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: name each stored image after the first sheet, scene or token that uses it.
WITH "named" AS (
    SELECT "key", "label", ROW_NUMBER() OVER (PARTITION BY "key" ORDER BY "rank") AS "pick"
    FROM (
        SELECT "avatarKey" AS "key", "name" || ' · avatar' AS "label", 1 AS "rank" FROM "characters" WHERE "avatarKey" IS NOT NULL
        UNION ALL SELECT "artKey", "name" || ' · arte', 2 FROM "characters" WHERE "artKey" IS NOT NULL
        UNION ALL SELECT "figureKey", "name" || ' · token isométrico', 3 FROM "characters" WHERE "figureKey" IS NOT NULL
        UNION ALL SELECT "mapKey", "name" || ' · mapa', 4 FROM "arena_scenes" WHERE "mapKey" IS NOT NULL
        UNION ALL SELECT "imageKey", COALESCE("name", 'Token') || ' · token', 5 FROM "arena_tokens" WHERE "imageKey" IS NOT NULL
    ) AS "uses"
)
UPDATE "media_assets" AS a SET "name" = LEFT("named"."label", 80)
FROM "named" WHERE "named"."key" = a."key" AND "named"."pick" = 1;

-- Backfill: newest first in the library root.
UPDATE "media_assets" AS a SET "position" = (o."ord" - 1)::int
FROM (SELECT "id", ROW_NUMBER() OVER (ORDER BY "createdAt" DESC, "id") AS "ord" FROM "media_assets") AS o
WHERE a."id" = o."id";
