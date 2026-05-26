/*
  Warnings:

  - Added the required column `creditUsage` to the `OrderAndPrize` table without a default value. This is not possible if the table is not empty.
  - Added the required column `originalCredit` to the `OrderAndPrize` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "OrderAndPrize" ADD COLUMN     "creditUsage" INTEGER NOT NULL,
ADD COLUMN     "originalCredit" INTEGER NOT NULL;
