-- CreateTable
CREATE TABLE "Shop" (
    "domain" TEXT NOT NULL,
    "hasSeenWelcomePopup" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shop_pkey" PRIMARY KEY ("domain")
);
