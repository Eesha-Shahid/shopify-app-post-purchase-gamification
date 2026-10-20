/*
  Warnings:

  - A unique constraint covering the columns `[generatedPreviewImageID]` on the table `GamificationCampaign` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "GamificationCampaign" ADD COLUMN     "generatedPreviewImageID" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "GamificationCampaign_generatedPreviewImageID_key" ON "GamificationCampaign"("generatedPreviewImageID");

-- AddForeignKey
ALTER TABLE "GamificationCampaign" ADD CONSTRAINT "GamificationCampaign_generatedPreviewImageID_fkey" FOREIGN KEY ("generatedPreviewImageID") REFERENCES "File"("id") ON DELETE SET NULL ON UPDATE CASCADE;
