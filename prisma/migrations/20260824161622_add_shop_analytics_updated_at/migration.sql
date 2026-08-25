-- AlterTable
ALTER TABLE "ShopAnalytics"
ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3);

ALTER TABLE "ShopAnalytics" ALTER COLUMN "updatedAt" DROP NOT NULL;