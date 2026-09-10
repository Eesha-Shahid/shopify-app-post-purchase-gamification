/*
  Warnings:

  - A unique constraint covering the columns `[backgroundImageID]` on the table `GamificationCampaign` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[backgroundImageMobileID]` on the table `GamificationCampaign` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[giftBoxClosedImageID]` on the table `GamificationCampaign` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[giftBoxOpenImageID]` on the table `GamificationCampaign` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "GamificationCampaign" ADD COLUMN     "backgroundImageID" TEXT,
ADD COLUMN     "backgroundImageMobileID" TEXT,
ADD COLUMN     "buttonTextFont" TEXT,
ADD COLUMN     "congratsMessageColor" TEXT,
ADD COLUMN     "congratsMessageColorEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "gameVisualsEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "giftBoxClosedImageID" TEXT,
ADD COLUMN     "giftBoxOpenImageID" TEXT,
ADD COLUMN     "playAgainButtonBorderColor" TEXT,
ADD COLUMN     "playAgainButtonBorderColorEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "playAgainButtonColor" TEXT,
ADD COLUMN     "playAgainButtonColorEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "playAgainTextColor" TEXT,
ADD COLUMN     "playAgainTextColorEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "textFont" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "GamificationCampaign_backgroundImageID_key" ON "GamificationCampaign"("backgroundImageID");

-- CreateIndex
CREATE UNIQUE INDEX "GamificationCampaign_backgroundImageMobileID_key" ON "GamificationCampaign"("backgroundImageMobileID");

-- CreateIndex
CREATE UNIQUE INDEX "GamificationCampaign_giftBoxClosedImageID_key" ON "GamificationCampaign"("giftBoxClosedImageID");

-- CreateIndex
CREATE UNIQUE INDEX "GamificationCampaign_giftBoxOpenImageID_key" ON "GamificationCampaign"("giftBoxOpenImageID");

-- AddForeignKey
ALTER TABLE "GamificationCampaign" ADD CONSTRAINT "GamificationCampaign_backgroundImageID_fkey" FOREIGN KEY ("backgroundImageID") REFERENCES "File"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GamificationCampaign" ADD CONSTRAINT "GamificationCampaign_backgroundImageMobileID_fkey" FOREIGN KEY ("backgroundImageMobileID") REFERENCES "File"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GamificationCampaign" ADD CONSTRAINT "GamificationCampaign_giftBoxClosedImageID_fkey" FOREIGN KEY ("giftBoxClosedImageID") REFERENCES "File"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GamificationCampaign" ADD CONSTRAINT "GamificationCampaign_giftBoxOpenImageID_fkey" FOREIGN KEY ("giftBoxOpenImageID") REFERENCES "File"("id") ON DELETE SET NULL ON UPDATE CASCADE;
