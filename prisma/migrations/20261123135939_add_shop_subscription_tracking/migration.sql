-- AlterTable
ALTER TABLE "Shop" ADD COLUMN     "hasActiveSubscription" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "subscriptionCheckedAt" TIMESTAMP(3);
