-- Tripulación Wears: programa de fidelización. Solo crea tablas y tipos
-- nuevos; no modifica ninguna tabla existente.

-- CreateEnum
CREATE TYPE "CrewMilesKind" AS ENUM ('COMPRA', 'REGALO', 'REFERIDO', 'AJUSTE');

-- CreateEnum
CREATE TYPE "CrewReviewStatus" AS ENUM ('PENDIENTE', 'APROBADA', 'DESCARTADA');

-- CreateTable
CREATE TABLE "CrewMember" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "birthday" TEXT,
    "level" INTEGER NOT NULL DEFAULT 0,
    "levelUntil" TIMESTAMP(3) NOT NULL,
    "referredById" TEXT,
    "referralPaid" BOOLEAN NOT NULL DEFAULT false,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrewMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrewMilesEntry" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "miles" INTEGER NOT NULL,
    "kind" "CrewMilesKind" NOT NULL,
    "note" TEXT,
    "amountUSD" DOUBLE PRECISION,
    "saleRef" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrewMilesEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrewRewardDelivery" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "rewardId" TEXT NOT NULL,
    "deliveredByUserId" TEXT,
    "deliveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrewRewardDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrewReview" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "stars" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "photoUrl" TEXT,
    "status" "CrewReviewStatus" NOT NULL DEFAULT 'PENDIENTE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrewReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrewRewardPhoto" (
    "rewardId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrewRewardPhoto_pkey" PRIMARY KEY ("rewardId")
);

-- CreateIndex
CREATE UNIQUE INDEX "CrewMember_phone_key" ON "CrewMember"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "CrewMember_number_key" ON "CrewMember"("number");

-- CreateIndex
CREATE UNIQUE INDEX "CrewMilesEntry_saleRef_key" ON "CrewMilesEntry"("saleRef");

-- CreateIndex
CREATE INDEX "CrewMilesEntry_memberId_createdAt_idx" ON "CrewMilesEntry"("memberId", "createdAt");

-- CreateIndex
CREATE INDEX "CrewRewardDelivery_memberId_rewardId_idx" ON "CrewRewardDelivery"("memberId", "rewardId");

-- CreateIndex
CREATE UNIQUE INDEX "CrewReview_memberId_key" ON "CrewReview"("memberId");

-- CreateIndex
CREATE INDEX "CrewReview_status_idx" ON "CrewReview"("status");

-- AddForeignKey
ALTER TABLE "CrewMember" ADD CONSTRAINT "CrewMember_referredById_fkey" FOREIGN KEY ("referredById") REFERENCES "CrewMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrewMilesEntry" ADD CONSTRAINT "CrewMilesEntry_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CrewMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrewRewardDelivery" ADD CONSTRAINT "CrewRewardDelivery_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CrewMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrewReview" ADD CONSTRAINT "CrewReview_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CrewMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
