-- CreateTable
CREATE TABLE "ShopAnalytics" (
    "id" SERIAL NOT NULL,
    "shop" TEXT NOT NULL,
    "aov" DOUBLE PRECISION NOT NULL,
    "rcr" DOUBLE PRECISION NOT NULL,
    "averageClv" DOUBLE PRECISION NOT NULL,
    "additionalRevenue" DOUBLE PRECISION NOT NULL,
    "shopxrRevenue" DOUBLE PRECISION NOT NULL,
    "monthlyRevenue" DOUBLE PRECISION NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShopAnalytics_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ShopAnalytics_shop_idx" ON "ShopAnalytics"("shop");

-- CreateIndex
CREATE UNIQUE INDEX "ShopAnalytics_shop_year_month_key" ON "ShopAnalytics"("shop", "year", "month");
