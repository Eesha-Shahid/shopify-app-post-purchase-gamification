-- AlterTable
ALTER TABLE "PrizeWinning" ADD COLUMN     "gamificationCampaignId" INTEGER;

-- CreateTable
CREATE TABLE "PrizeReservation" (
    "id" SERIAL NOT NULL,
    "prizeID" INTEGER NOT NULL,
    "orderAndPrizeID" BIGINT NOT NULL,
    "campaignID" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "claimed" BOOLEAN NOT NULL DEFAULT false,
    "createAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrizeReservation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PrizeReservation_orderAndPrizeID_idx" ON "PrizeReservation"("orderAndPrizeID");

-- CreateIndex
CREATE INDEX "PrizeReservation_prizeID_idx" ON "PrizeReservation"("prizeID");

-- CreateIndex
CREATE INDEX "PrizeReservation_campaignID_idx" ON "PrizeReservation"("campaignID");

-- AddForeignKey
ALTER TABLE "PrizeWinning" ADD CONSTRAINT "PrizeWinning_gamificationCampaignId_fkey" FOREIGN KEY ("gamificationCampaignId") REFERENCES "GamificationCampaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrizeReservation" ADD CONSTRAINT "PrizeReservation_prizeID_fkey" FOREIGN KEY ("prizeID") REFERENCES "Prize"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrizeReservation" ADD CONSTRAINT "PrizeReservation_orderAndPrizeID_fkey" FOREIGN KEY ("orderAndPrizeID") REFERENCES "OrderAndPrize"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrizeReservation" ADD CONSTRAINT "PrizeReservation_campaignID_fkey" FOREIGN KEY ("campaignID") REFERENCES "GamificationCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
