DROP TABLE IF EXISTS "PrizeWinning" CASCADE;
DROP TABLE IF EXISTS "Prize" CASCADE;
DROP TABLE IF EXISTS "OrderAndPrize" CASCADE;
DROP TABLE IF EXISTS "GamificationCampaign" CASCADE;
DROP TABLE IF EXISTS "File" CASCADE;
DROP TABLE IF EXISTS "Session" CASCADE;

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT,
    "expires" TIMESTAMP(3),
    "accessToken" TEXT NOT NULL,
    "userId" BIGINT,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT,
    "accountOwner" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT,
    "collaborator" BOOLEAN DEFAULT false,
    "emailVerified" BOOLEAN DEFAULT false,
    "refreshToken" TEXT,
    "refreshTokenExpires" TIMESTAMP(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "File" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "File_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prize" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "message" TEXT,
    "type" INTEGER NOT NULL,
    "winningProbabilityMode" INTEGER NOT NULL,
    "winningProbabilityValue" INTEGER NOT NULL,
    "imageFileID" TEXT,
    "discountCode" TEXT,
    "products" BIGINT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "campaignID" INTEGER NOT NULL,

    CONSTRAINT "Prize_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrizeWinning" (
    "id" SERIAL NOT NULL,
    "prizeID" INTEGER NOT NULL,
    "orderAndPrizeID" BIGINT NOT NULL,
    "createAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrizeWinning_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GamificationCampaign" (
    "id" SERIAL NOT NULL,
    "shop" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" INTEGER NOT NULL,
    "start" TIMESTAMP(3) NOT NULL,
    "end" TIMESTAMP(3),
    "gameType" INTEGER NOT NULL,
    "creditPerAmount" INTEGER NOT NULL,
    "playCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GamificationCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderAndPrize" (
    "id" BIGINT NOT NULL,
    "shop" TEXT NOT NULL,
    "orderNumber" BIGINT NOT NULL,
    "customerID" BIGINT NOT NULL,
    "remainingCredit" INTEGER NOT NULL,
    "gameToken" TEXT NOT NULL,
    "hmac" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "campaignID" INTEGER NOT NULL,

    CONSTRAINT "OrderAndPrize_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Prize_imageFileID_key" ON "Prize"("imageFileID");

-- CreateIndex
CREATE INDEX "Prize_imageFileID_idx" ON "Prize"("imageFileID");

-- CreateIndex
CREATE INDEX "Prize_campaignID_idx" ON "Prize"("campaignID");

-- CreateIndex
CREATE INDEX "PrizeWinning_orderAndPrizeID_idx" ON "PrizeWinning"("orderAndPrizeID");

-- CreateIndex
CREATE INDEX "PrizeWinning_prizeID_idx" ON "PrizeWinning"("prizeID");

-- CreateIndex
CREATE UNIQUE INDEX "OrderAndPrize_gameToken_key" ON "OrderAndPrize"("gameToken");

-- CreateIndex
CREATE UNIQUE INDEX "OrderAndPrize_hmac_key" ON "OrderAndPrize"("hmac");

-- CreateIndex
CREATE INDEX "OrderAndPrize_campaignID_idx" ON "OrderAndPrize"("campaignID");

-- AddForeignKey
ALTER TABLE "Prize" ADD CONSTRAINT "Prize_imageFileID_fkey" FOREIGN KEY ("imageFileID") REFERENCES "File"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prize" ADD CONSTRAINT "Prize_campaignID_fkey" FOREIGN KEY ("campaignID") REFERENCES "GamificationCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrizeWinning" ADD CONSTRAINT "PrizeWinning_prizeID_fkey" FOREIGN KEY ("prizeID") REFERENCES "Prize"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrizeWinning" ADD CONSTRAINT "PrizeWinning_orderAndPrizeID_fkey" FOREIGN KEY ("orderAndPrizeID") REFERENCES "OrderAndPrize"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderAndPrize" ADD CONSTRAINT "OrderAndPrize_campaignID_fkey" FOREIGN KEY ("campaignID") REFERENCES "GamificationCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
