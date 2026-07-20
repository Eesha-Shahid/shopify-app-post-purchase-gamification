CREATE UNIQUE INDEX "unique_active_prize_reservation" ON "PrizeReservation" ("prizeID")
WHERE
    claimed = false;