-- Jornal: documentos da sessão com pastas e acesso por conta (ou para todos os jogadores).
-- CreateTable
CREATE TABLE "journal_folders" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" UUID,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "journal_folders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_documents" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "folderId" UUID,
    "position" INTEGER NOT NULL DEFAULT 0,
    "imageKey" TEXT,
    "body" TEXT NOT NULL DEFAULT '',
    "gmNotes" TEXT NOT NULL DEFAULT '',
    "sharedWithAll" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "journal_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journal_access" (
    "documentId" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "journal_access_pkey" PRIMARY KEY ("documentId","accountId")
);

-- CreateIndex
CREATE INDEX "journal_folders_parentId_idx" ON "journal_folders"("parentId");

-- CreateIndex
CREATE INDEX "journal_documents_folderId_idx" ON "journal_documents"("folderId");

-- CreateIndex
CREATE INDEX "journal_documents_imageKey_idx" ON "journal_documents"("imageKey");

-- CreateIndex
CREATE INDEX "journal_access_accountId_idx" ON "journal_access"("accountId");

-- AddForeignKey
ALTER TABLE "journal_folders" ADD CONSTRAINT "journal_folders_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "journal_folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_documents" ADD CONSTRAINT "journal_documents_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "journal_folders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_access" ADD CONSTRAINT "journal_access_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "journal_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_access" ADD CONSTRAINT "journal_access_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
