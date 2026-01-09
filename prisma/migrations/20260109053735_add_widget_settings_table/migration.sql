-- CreateTable
CREATE TABLE "WidgetSettings" (
    "id" SERIAL NOT NULL,
    "shop" TEXT NOT NULL,
    "iconDisplay" TEXT NOT NULL,
    "iconBg" TEXT NOT NULL,
    "iconColor" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "verticalPosVal" INTEGER NOT NULL,
    "horizontalPosVal" INTEGER NOT NULL,

    CONSTRAINT "WidgetSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WidgetSettings_shop_key" ON "WidgetSettings"("shop");
