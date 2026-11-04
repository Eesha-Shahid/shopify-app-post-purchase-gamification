/*
  Warnings:

  - A unique constraint covering the columns `[shop,themeId]` on the table `ThemeCompatibility` will be added. If there are existing duplicate values, this will fail.
  - Made the column `themeId` on table `ThemeCompatibility` required. This step will fail if there are existing NULL values in that column.

*/
-- DropIndex
DROP INDEX "ThemeCompatibility_shop_key";

-- AlterTable
ALTER TABLE "ThemeCompatibility" ALTER COLUMN "themeId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "ThemeCompatibility_shop_themeId_key" ON "ThemeCompatibility"("shop", "themeId");
