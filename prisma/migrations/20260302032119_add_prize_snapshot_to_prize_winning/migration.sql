/*
  Warnings:

  - Added the required column `prizeSnapshot` to the `PrizeWinning` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "PrizeWinning" ADD COLUMN     "prizeSnapshot" JSONB NOT NULL;
