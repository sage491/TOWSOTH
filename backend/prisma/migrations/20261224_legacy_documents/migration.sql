-- CreateTable
CREATE TABLE "LegacyDocument" (
    "id" UUID NOT NULL,
    "modelName" TEXT NOT NULL,
    "collectionName" TEXT NOT NULL,
    "mongoId" TEXT NOT NULL,
    "institutionId" TEXT,
    "document" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LegacyDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LegacyDocument_modelName_idx" ON "LegacyDocument"("modelName");

-- CreateIndex
CREATE INDEX "LegacyDocument_institutionId_idx" ON "LegacyDocument"("institutionId");

-- CreateIndex
CREATE INDEX "LegacyDocument_collectionName_idx" ON "LegacyDocument"("collectionName");

-- CreateIndex
CREATE UNIQUE INDEX "LegacyDocument_modelName_mongoId_key" ON "LegacyDocument"("modelName", "mongoId");
