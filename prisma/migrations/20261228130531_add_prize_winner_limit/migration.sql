-- AlterTable
ALTER TABLE "Prize"
ADD COLUMN "winnerCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "winnerLimit" INTEGER;

UPDATE "Prize" p
SET
    "winnerCount" = (
        SELECT COUNT(*)
        FROM "GameSession" gs
        WHERE
            gs."prizeID" = p."id"
            AND gs."status" = 'COMPLETED'
    );