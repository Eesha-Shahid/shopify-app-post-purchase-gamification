/*
  Warnings:

  - You are about to drop the column `accountEmail` on the `Integration` table. All the data in the column will be lost.
  - You are about to drop the column `accountName` on the `Integration` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Integration" DROP COLUMN "accountEmail",
DROP COLUMN "accountName";
