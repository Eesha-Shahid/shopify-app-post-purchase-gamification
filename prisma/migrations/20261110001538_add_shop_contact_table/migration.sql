-- CreateTable
CREATE TABLE "Shop" (
    "domain" TEXT NOT NULL,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "installedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uninstalledAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shop_pkey" PRIMARY KEY ("domain")
);
