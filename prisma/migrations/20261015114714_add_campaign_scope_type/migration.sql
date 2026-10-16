-- CreateEnum
CREATE TYPE "CreditScopeType" AS ENUM ('ALL', 'SPECIFIC');

-- AlterTable
ALTER TABLE "GamificationCampaign" ADD COLUMN     "scopeType" "CreditScopeType" NOT NULL DEFAULT 'ALL';
