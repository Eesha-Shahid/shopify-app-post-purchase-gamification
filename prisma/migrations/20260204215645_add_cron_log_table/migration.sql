-- AlterTable
ALTER TABLE "ShopAnalytics" ALTER COLUMN "aov" DROP NOT NULL,
ALTER COLUMN "rcr" DROP NOT NULL,
ALTER COLUMN "averageClv" DROP NOT NULL,
ALTER COLUMN "additionalRevenue" DROP NOT NULL,
ALTER COLUMN "shopxrRevenue" DROP NOT NULL;

-- CreateTable
CREATE TABLE "cron_log" (
    "id" SERIAL NOT NULL,
    "jobName" TEXT NOT NULL,
    "shop" TEXT,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "error" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "cron_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cron_log_jobName_idx" ON "cron_log"("jobName");

-- CreateIndex
CREATE INDEX "cron_log_shop_idx" ON "cron_log"("shop");

-- CreateIndex
CREATE INDEX "cron_log_year_month_idx" ON "cron_log"("year", "month");

-- CreateIndex
CREATE INDEX "cron_log_shop_year_month_idx" ON "cron_log"("shop", "year", "month");
