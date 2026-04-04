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
import { getOrderAndPrizeByID, getOrderNote, updateOrderNote } from ".";
import { error, log } from "app/utils/logger";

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

    return prepareSuccessResponse(data, "Prize Added Successfully");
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
    });

    if (!data) throw new HttpError("Invalid Order ID", 404);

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

    const prizes = orderAndPrize.data.prizes.map(
      (item: { prize: IPrize; prizeSnapshot: PrizeSnapshot }) => {
        const snapshot = item.prizeSnapshot as unknown as
          | PrizeSnapshot
          | undefined;
        return snapshot ? snapshot.name : item.prize.name;
      },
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
    return prepareFailedResponse(error, "Failed to Add Prize Note To Order");
  }
};

const generatePrize = async (
  shop: string,
  orderID: number,
  campaignID: number,
  prizes: IPrize[],
  playCount: number,
) => {
  const ctx = "api/prize.server.ts";
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    // Check game credit count (mode = 2)
    const match = prizes.find(
      (p) =>
        p.winningProbability.mode === 2 &&
        p.winningProbability.value === playCount + 1,
    );
    if (match) {
      await db.$transaction(async (tx) => {
        const existingReservation = await db.prizeReservation.findFirst({
          where: { prizeID: match.id },
        });
        const now = new Date();

        if (existingReservation) {
          log(ctx, "Existing prize reservation found", { reservation: existingReservation });

          // If existing reservation is for the same order and not expired, extend the reservation
          if (Number(existingReservation.orderAndPrizeID) === orderID) {
            const reservation = await tx.prizeReservation.update({
              where: { id: existingReservation.id },
              data: {
                expiresAt: new Date(Date.now() + 1 * 60 * 1000), // 1 minute from now
              },
            });
            log(ctx, `Extending existing prize reservation to 1min`, {
              reservation,
            });
          }
          // If existing reservation is expired, delete it and allow new prize generation
          else if (existingReservation.expiresAt < now) {
            await tx.prizeReservation.delete({
              where: { id: existingReservation.id },
            });
            const reservation = await tx.prizeReservation.create({
              data: {
                campaignID: campaignID,
                orderAndPrizeID: orderID,
                prizeID: match.id,
                expiresAt: new Date(Date.now() + 1 * 60 * 1000), // 1 minute from now
              },
            });
            log(
              ctx,
              `Existing prize reservation expired. Creating new reservation`,
              { reservation },
            );
          }
        } 
        // No existing reservation, create a new one
        else {
          const reservation = await tx.prizeReservation.create({
            data: {
              campaignID: campaignID,
              orderAndPrizeID: orderID,
              prizeID: match.id,
              expiresAt: new Date(Date.now() + 1 * 60 * 1000), // 1 minute from now
            },
          });
          log(ctx, `Creating new prize reservation`, { reservation });
        }
      });
      return prepareSuccessResponse(
        match,
        "Prize Generated Successfully",
      );
    }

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
        log(ctx, "Selected prize based on weighted probability", { prize });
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

export { getPrizeByID, addPrizeToOrder, addPrizeNoteToOrder, generatePrize };
