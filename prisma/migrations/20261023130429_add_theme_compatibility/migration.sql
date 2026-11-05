-- CreateTable
CREATE TABLE "ThemeCompatibility" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "themeId" TEXT,
    "themeName" TEXT,
    "lastPingAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ThemeCompatibility_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ThemeCompatibility_shop_key" ON "ThemeCompatibility"("shop");
