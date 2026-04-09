/*
  Warnings:

  - Added the required column `shop` to the `PrizeReservation` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "PrizeReservation" ADD COLUMN     "shop" TEXT NOT NULL;
