-- CreateTable
CREATE TABLE "ShopInstall" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "email" TEXT,
    "firstName" TEXT,
    "lastName" TEXT,
    "installedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uninstalledAt" TIMESTAMP(3),

    CONSTRAINT "ShopInstall_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShopInstall_shop_key" ON "ShopInstall"("shop");

-- CreateIndex
CREATE INDEX "ShopInstall_shop_idx" ON "ShopInstall"("shop");
