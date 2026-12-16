-- CreateEnum
CREATE TYPE "AiProposalStatus" AS ENUM ('PENDING', 'APPROVED', 'DISMISSED');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "badge" TEXT,
ADD COLUMN     "descriptionTe" TEXT,
ADD COLUMN     "occasionTags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "shaderPreset" TEXT NOT NULL DEFAULT 'silk';

-- CreateTable
CREATE TABLE "interaction_events" (
    "id" TEXT NOT NULL,
    "sessionId" VARCHAR(80) NOT NULL,
    "productId" TEXT,
    "eventType" VARCHAR(60) NOT NULL,
    "zone" VARCHAR(40),
    "durationMs" INTEGER,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interaction_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "search_logs" (
    "id" TEXT NOT NULL,
    "sessionId" VARCHAR(80) NOT NULL,
    "query" VARCHAR(200) NOT NULL,
    "resultsCount" INTEGER NOT NULL,
    "filtersJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_proposals" (
    "id" TEXT NOT NULL,
    "type" VARCHAR(60) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "summary" TEXT NOT NULL,
    "payloadJson" JSONB NOT NULL,
    "status" "AiProposalStatus" NOT NULL DEFAULT 'PENDING',
    "createdByAdminId" TEXT NOT NULL,
    "resolvedByAdminId" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "interaction_events_eventType_createdAt_idx" ON "interaction_events"("eventType", "createdAt");

-- CreateIndex
CREATE INDEX "interaction_events_productId_eventType_idx" ON "interaction_events"("productId", "eventType");

-- CreateIndex
CREATE INDEX "interaction_events_sessionId_createdAt_idx" ON "interaction_events"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "search_logs_query_resultsCount_idx" ON "search_logs"("query", "resultsCount");

-- CreateIndex
CREATE INDEX "search_logs_createdAt_idx" ON "search_logs"("createdAt");

-- CreateIndex
CREATE INDEX "ai_proposals_status_createdAt_idx" ON "ai_proposals"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "interaction_events" ADD CONSTRAINT "interaction_events_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
