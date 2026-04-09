import {
  prepareSuccessResponse,
  prepareFailedResponse,
  resolveAll,
  getStatusText,
} from "app/utils";
import { HttpError } from "app/utils/error";
import db from "app/db.server";
import { IPrize, PrizeSnapshot } from "app/definitions/types";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import {
  getOrderAndPrizeByID,
  getOrderNote,
  updateOrderNote,
  createPrizeReservation,
  extendPrizeReservation,
  getUnclaimedPrizeReservation,
  replacePrizeReservation,
} from "app/api";
import { error, log } from "app/utils/logger";
import { Prisma } from "@prisma/client";

const getPrizesByCampaignID = async (
  tx: Prisma.TransactionClient,
  shop: string,
  campaignID: number,
) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    if (!campaignID) throw new HttpError("Missing Campaign ID", 400);
    const result = await tx.prize.findMany({
      where: { campaignID: campaignID, deletedAt: null },
      include: { imageFile: true },
    });
    const prizes: IPrize[] = (result ?? []).map((prize) => ({
      ...prize,
      products: (prize.products ?? []).map((productID) => Number(productID)),
      message: prize.message ?? undefined,
      winningProbability: {
        mode: prize.winningProbabilityMode,
        value: prize.winningProbabilityValue,
      },
    }));
    return prepareSuccessResponse(
      prizes,
      "Prizes Fetched By Campaign ID Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(
      error,
      "Failed to Fetch Prizes By Campaign ID",
    );
  }
};

const addPrizeToOrder = async (orderID: number, prizeID: number) => {
  try {
    if (!orderID) throw new HttpError("Missing Order ID", 400);
    if (!prizeID) throw new HttpError("Missing Prize ID", 400);

    const prize = await db.prize.findUnique({
      where: { id: prizeID },
      select: {
        id: true,
        name: true,
        message: true,
        type: true,
        imageFileID: true,
      },
    });

    if (!prize) throw new HttpError("Prize not found", 404);

    const data = await db.prizeWinning.create({
      data: {
        orderAndPrizeID: orderID,
        prizeID: prizeID,
        prizeSnapshot: {
          name: prize.name,
          message: prize.message,
          type: prize.type,
          imageFileID: prize.imageFileID,
        },
      },
    });

    return prepareSuccessResponse(
      {
        ...data,
        orderAndPrizeID: Number(data.orderAndPrizeID),
      },
      "Prize Added Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Add Prize");
  }
};

const getPrizeByID = async (prizeID: number): Promise<Response> => {
  try {
    if (!prizeID) throw new HttpError("Missing Prize ID", 400);

    const data = await db.prize.findUnique({
      where: { id: prizeID },
      include: { imageFile: true },
    });

    if (!data) throw new HttpError("Invalid Prize ID", 404);

    return prepareSuccessResponse(
      {
        ...data,
        products: data.products.map((productID) => Number(productID)),
      },
      "Prize Fetched Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Fetched Prize");
  }
};

const addPrizeNoteToOrder = async (
  admin: AdminApiContext,
  shop: string,
  orderID: number,
): Promise<Response> => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    const [orderAndPrize] = await resolveAll([
      getOrderAndPrizeByID(shop, orderID),
    ]);
    if (orderAndPrize.error) throw new Error(orderAndPrize.error);

    const prizes = orderAndPrize.data.prizes
      .filter((item: { prize: IPrize }) => item.prize?.type === 3)
      .map(
        (item: { prize: IPrize; prizeSnapshot?: PrizeSnapshot }) =>
          item.prizeSnapshot?.name ?? item.prize.name,
      );

    // 1) Aggregate counts by prize name
    const counts = new Map<string, number>();
    for (const prize of prizes) {
      const key = prize.trim();
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    if (counts.size === 0)
      return prepareSuccessResponse(
        null,
        "Prize Note Added To Order Successfully",
      );

    // 2) Build lines
    const lines: string[] = [];
    for (const [name, count] of counts.entries()) {
      let formatted: string;
      if (count === 1) {
        formatted = name;
      } else {
        formatted = `${name} (${count})`;
      }
      lines.push(`- ${formatted}`);
    }

    // 3) Combine into a block
    const header = "Post-purchase game prizes:";
    const prizeBlock = header + "\n" + lines.join("\n");

    // Get existing note
    const [existingNote] = await resolveAll([getOrderNote(admin, orderID)]);
    if (existingNote.error) throw new Error(existingNote.error);

    let newNote = existingNote.data ?? "";
    const headerIndex = newNote.indexOf(header);
    if (headerIndex !== -1) {
      const beforeHeader = newNote.substring(0, headerIndex);
      newNote = beforeHeader.trim() + "\n\n" + prizeBlock;
    } else {
      newNote = newNote.trim()
        ? newNote.trim() + "\n\n" + prizeBlock
        : prizeBlock;
    }

    const [updateNoteResponse] = await resolveAll([
      updateOrderNote(admin, orderID, newNote),
    ]);
    if (updateNoteResponse.error) throw new Error(updateNoteResponse.error);
    return prepareSuccessResponse(
      updateNoteResponse.data,
      "Prize Note Added To Order Successfully",
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return prepareFailedResponse(error.message, null, error.status);
    }
    return prepareFailedResponse(error, "Failed to Add Prize Note To Order");
  }
};

const generatePrize = async (
  passedTx: Prisma.TransactionClient | null,
  shop: string,
  orderID: number,
  campaignID: number,
  prizes: IPrize[],
  playCount: number,
) => {
  const ctx = "api/prize.server.ts";
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);

    const result = await db.$transaction(async (builtInTx) => {
      const tx = passedTx ?? builtInTx;
      // Step 1: Find lowest unclaimed reservation
      const [unclaimedReservation] = await resolveAll([
        getUnclaimedPrizeReservation(tx, shop, campaignID),
      ]);
      if (unclaimedReservation.error)
        throw new Error(unclaimedReservation.error);

      const now = new Date();

      if (unclaimedReservation.data) {
        const prize = prizes.find(
          (prize) => prize.id === unclaimedReservation.data.prizeID,
        );

        const expiresAt = new Date(unclaimedReservation.data.expiresAt);

        // If prize is reserved by same order ID
        if (Number(unclaimedReservation.data.orderAndPrizeID) === orderID) {
          const [reservation] = await resolveAll([
            extendPrizeReservation(tx, shop, unclaimedReservation.data.id),
          ]);
          if (reservation.error) throw new Error(reservation.error);
          log(ctx, `Extending Prize Reservation`, {
            reservation: reservation.data,
          });
          return prepareSuccessResponse(prize, "Prize Generated Successfully");
        }

        // If the reservation has expired
        else if (expiresAt < now) {
          const [replaceResponse] = await resolveAll([
            replacePrizeReservation(
              tx,
              shop,
              unclaimedReservation.data.id,
              orderID,
            ),
          ]);
          if (replaceResponse.error) throw new Error(replaceResponse.error);
          log(ctx, `Prize Reservation Replaced`, {
            reservation: replaceResponse.data,
          });
          return prepareSuccessResponse(prize, "Prize Generated Successfully");
        }
      }

      // Step 2: Find any credit based prize
      const prize = prizes.find(
        (p) =>
          p.winningProbability.mode === 2 &&
          p.winningProbability.value === playCount + 1,
      );
      if (prize) {
        const reservationResponse = await createPrizeReservation(
          tx,
          shop,
          campaignID,
          orderID,
          prize.id,
        );
        const reservation = await reservationResponse.json();
        if (reservation.error)
          throw new HttpError(reservation.error, reservationResponse.status);
        log(ctx, `Creating new prize reservation`, {
          reservation: reservation.data,
        });
        return prepareSuccessResponse(prize, "Prize Generated Successfully");
      }
    });

    if (result) {
      return result;
    }

    // Step 3: Finy any probability based prize
    const weightedPrizes = prizes.filter(
      (p) => p.winningProbability.mode === 1 && p.winningProbability.value,
    );

    const totalWeight = weightedPrizes?.reduce(
      (sum, p) => sum + (p.winningProbability.value || 0),
      0,
    );

    let random = Math.random() * totalWeight;
    for (const prize of weightedPrizes) {
      random -= prize.winningProbability.value || 0;
      if (random <= 0) {
        return prepareSuccessResponse(prize, "Prize Generated Successfully");
      }
    }

    return prepareSuccessResponse(
      prizes.find((p) => p.type === 4) || prizes[0],
      "Prize Generated Successfully",
    );
  } catch (err) {
    const errMsg = "Failed to Generate Prize";
    if (err instanceof HttpError) {
      error(
        ctx,
        errMsg,
        `${err.message} ${err.status} ${getStatusText(err.status)}`,
      );
    }
    error(ctx, errMsg, `${err} ${500} ${getStatusText(500)}`);
    return prepareFailedResponse(err, errMsg);
  }
};

export {
  getPrizeByID,
  getPrizesByCampaignID,
  addPrizeToOrder,
  addPrizeNoteToOrder,
  generatePrize,
};
