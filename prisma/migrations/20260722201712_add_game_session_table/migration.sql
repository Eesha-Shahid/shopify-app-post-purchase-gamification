/*
  Warnings:

  - You are about to drop the `PrizeReservation` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `PrizeWinning` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "GamePlayStatus" AS ENUM ('PENDING', 'COMPLETED');

-- DropForeignKey
ALTER TABLE "PrizeReservation" DROP CONSTRAINT "PrizeReservation_campaignID_fkey";

-- DropForeignKey
ALTER TABLE "PrizeReservation" DROP CONSTRAINT "PrizeReservation_orderAndPrizeID_fkey";

-- DropForeignKey
ALTER TABLE "PrizeReservation" DROP CONSTRAINT "PrizeReservation_prizeID_fkey";

-- DropForeignKey
ALTER TABLE "PrizeWinning" DROP CONSTRAINT "PrizeWinning_gamificationCampaignId_fkey";

-- DropForeignKey
ALTER TABLE "PrizeWinning" DROP CONSTRAINT "PrizeWinning_orderAndPrizeID_fkey";

-- DropForeignKey
ALTER TABLE "PrizeWinning" DROP CONSTRAINT "PrizeWinning_prizeID_fkey";

-- DropTable
DROP TABLE "PrizeReservation";

-- DropTable
DROP TABLE "PrizeWinning";

-- CreateTable
CREATE TABLE "GameSession" (
    "id" SERIAL NOT NULL,
    "sessionID" TEXT NOT NULL,
    "status" "GamePlayStatus" NOT NULL DEFAULT 'PENDING',
    "playNumber" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "prizeID" INTEGER,
    "prizeSnapshot" JSONB,
    "orderAndPrizeID" BIGINT NOT NULL,

    CONSTRAINT "GameSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameSession_sessionID_key" ON "GameSession"("sessionID");

-- CreateIndex
CREATE INDEX "GameSession_prizeID_idx" ON "GameSession"("prizeID");

-- CreateIndex
CREATE INDEX "GameSession_orderAndPrizeID_idx" ON "GameSession"("orderAndPrizeID");

-- CreateIndex
CREATE INDEX "GameSession_sessionID_idx" ON "GameSession"("sessionID");

-- AddForeignKey
ALTER TABLE "GameSession" ADD CONSTRAINT "GameSession_prizeID_fkey" FOREIGN KEY ("prizeID") REFERENCES "Prize"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameSession" ADD CONSTRAINT "GameSession_orderAndPrizeID_fkey" FOREIGN KEY ("orderAndPrizeID") REFERENCES "OrderAndPrize"("id") ON DELETE CASCADE ON UPDATE CASCADE;
