import {
  prepareSuccessResponse,
  prepareFailedResponse,
  getStatusText,
  unwrap,
} from "app/utils";
import { HttpError } from "app/utils/error";
import db from "app/db.server";
import { IPrize } from "app/definitions/types";
import {
  createPrizeReservation,
  extendPrizeReservation,
  getUnclaimedPrizeReservation,
  replacePrizeReservation,
} from "app/api";
import { error, log } from "app/utils/logger";
import { PrizeReservation } from "@prisma/client";
import { withCampaignLock } from "redis/lib/lock.server";

const getPrizesByCampaignID = async (
  shop: string,
  campaignID: number,
) => {
  try {
    if (!shop) throw new HttpError("Unauthorized Access", 401);
    if (!campaignID) throw new HttpError("Missing Campaign ID", 400);
    const result = await db.prize.findMany({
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

// const generatePrize = async (
//   passedTx: Prisma.TransactionClient | null,
//   shop: string,
//   orderID: number,
//   campaignID: number,
//   prizes: IPrize[],
//   playCount: number,
// ) => {
//   const ctx = "api/prize.server.ts";
//   try {
//     if (!shop) throw new HttpError("Unauthorized Access", 401);

//     const transactionResult = await db.$transaction(async (builtInTx) => {
//       const tx = passedTx ?? builtInTx;
      
//       // Step 1: Check if there is any unclaimed reservation
//       const unclaimedReservation = await unwrap<PrizeReservation | null>(
//         await getUnclaimedPrizeReservation(tx, shop, campaignID),
//       );

//       const now = new Date();

//       let found = false;
//       if (unclaimedReservation) {
//         const { id, prizeID, expiresAt, orderAndPrizeID } =
//           unclaimedReservation;

//         // If prize is reserved by same order ID
//         if (Number(orderAndPrizeID) === orderID) {
//           const reservation = await unwrap<PrizeReservation>(
//             await extendPrizeReservation(tx, shop, id),
//           );
//           log(ctx, `Extending Prize Reservation`, {
//             reservation,
//           });
//           found = true;
//         }

//         // If the reservation has expired
//         else if (new Date(expiresAt) < now) {
//           const reservation = await unwrap<PrizeReservation>(
//             await replacePrizeReservation(tx, shop, id, orderID),
//           );
//           log(ctx, `Prize Reservation Replaced`, {
//             reservation,
//           });
//           found = true;
          
//         }

//         if (found) {
//           const prize = prizes.find((prize) => prize.id === prizeID);
//           return prepareSuccessResponse(prize, "Prize Generated Successfully");
//         }
//       }

//       // Step 2: Find any credit based prize
//       const prize = prizes.find(
//         (p) =>
//           p.winningProbability.mode === 2 &&
//           p.winningProbability.value === playCount + 1,
//       );
//       if (prize) {
//         const reservation = await unwrap<PrizeReservation>(
//           await createPrizeReservation(tx, shop, campaignID, orderID, prize.id),
//         );
//         log(ctx, `Creating new prize reservation`, {
//           reservation,
//         });
//         return prepareSuccessResponse(prize, "Prize Generated Successfully");
//       }
//     });

//     if (transactionResult) {
//       return transactionResult;
//     }

//     // Step 3: Finy any probability based prize
//     const weightedPrizes = prizes.filter(
//       (p) => p.winningProbability.mode === 1 && p.winningProbability.value,
//     );

//     const totalWeight = weightedPrizes?.reduce(
//       (sum, p) => sum + (p.winningProbability.value || 0),
//       0,
//     );

//     let random = Math.random() * totalWeight;
//     for (const prize of weightedPrizes) {
//       random -= prize.winningProbability.value || 0;
//       if (random <= 0) {
//         return prepareSuccessResponse(prize, "Prize Generated Successfully");
//       }
//     }

//     return prepareSuccessResponse(
//       prizes.find((p) => p.type === 4) || prizes[0],
//       "Prize Generated Successfully",
//     );
//   } catch (err) {
//     const errMsg = "Failed to Generate Prize";
//     if (err instanceof HttpError) {
//       error(
//         ctx,
//         errMsg,
//         `${err.message} ${err.status} ${getStatusText(err.status)}`,
//       );
//     }
//     error(ctx, errMsg, `${err} ${500} ${getStatusText(500)}`);
//     return prepareFailedResponse(err, errMsg);
//   }
// };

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

    return await withCampaignLock(campaignID, async () => {
      // Step 1: Check if there is any unclaimed reservation
      const unclaimedReservation = await unwrap<PrizeReservation | null>(
        await getUnclaimedPrizeReservation(shop, campaignID),
      );

      const now = new Date();

      let found = false;
      if (unclaimedReservation) {
        const { id, prizeID, expiresAt, orderAndPrizeID } =
          unclaimedReservation;

        // If prize is reserved by same order ID
        if (Number(orderAndPrizeID) === orderID) {
          const reservation = await unwrap<PrizeReservation>(
            await extendPrizeReservation(shop, id),
          );
          log(ctx, `Extending Prize Reservation`, { reservation });
          found = true;
        }

        // If the reservation has expired
        else if (new Date(expiresAt) < now) {
          const reservation = await unwrap<PrizeReservation>(
            await replacePrizeReservation(shop, id, orderID),
          );
          log(ctx, `Prize Reservation Replaced`, { reservation });
          found = true;
        }

        if (found) {
          const prize = prizes.find((prize) => prize.id === prizeID);
          return prepareSuccessResponse(prize, "Prize Generated Successfully");
        }

        // Active reservation held by another order — fall through to probability
        if (new Date(expiresAt) > now) {
          log(ctx, "Credit prize reserved by another order, falling through", {
            prizeID,
            reservedBy: orderAndPrizeID,
            orderID,
          });
        }
      }

      // Step 2: Find any credit based prize
      const prize = prizes.find(
        (p) =>
          p.winningProbability.mode === 2 &&
          p.winningProbability.value === playCount + 1,
      );
      if (prize) {
        try {
          const reservation = await unwrap<PrizeReservation>(
            await createPrizeReservation(shop, campaignID, orderID, prize.id),
          );
          log(ctx, `Creating new prize reservation`, { reservation });
          return prepareSuccessResponse(prize, "Prize Generated Successfully");
        } catch (err) {
          // Unique constraint violated — another concurrent request beat us
          // Fall through to probability selection
          log(ctx, "Reservation race lost, falling through to probability", {
            prizeID: prize.id,
            orderID,
          });
        }
      }

      // Step 3: Find any probability based prize
      const weightedPrizes = prizes.filter(
        (p) =>
          p.winningProbability.mode === 1 &&
          p.winningProbability.value 
      );

      const totalWeight = weightedPrizes.reduce(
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
    });
  } catch (err) {
    const errMsg = "Failed to Generate Prize";
    if (err instanceof HttpError) {
      error(ctx, errMsg, `${err.message} ${err.status} ${getStatusText(err.status)}`);
    }
    error(ctx, errMsg, `${err} ${500} ${getStatusText(500)}`);
    return prepareFailedResponse(err, errMsg);
  }
};

export {
  getPrizeByID,
  getPrizesByCampaignID,
  addPrizeToOrder,
  generatePrize,
};
