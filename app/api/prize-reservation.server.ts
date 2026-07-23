// import db from "app/db.server";
// import { HttpError } from "app/utils/error";
// import { Prisma, PrizeReservation } from "@prisma/client";
// import {
//   prepareFailedResponse,
//   prepareSuccessResponse,
//   resolveAll,
//   unwrap,
// } from "app/utils";
// import { IPrize } from "app/definitions/types";
// import { log } from "app/utils/logger";

// const getPrizeReservations = async (shop: string) => {
//   try {
//     if (!shop) throw new HttpError("Unauthorized Access", 401);
//     const result = await db.prizeReservation.findMany({
//       where: { shop: shop },
//     });
//     const reservations = result.map((reservation) => ({
//       ...reservation,
//       orderAndPrizeID: Number(reservation.orderAndPrizeID),
//     }));
//     return prepareSuccessResponse(
//       reservations,
//       "Prize Rservations Fetched Successfully",
//     );
//   } catch (error) {
//     if (error instanceof HttpError) {
//       return prepareFailedResponse(error.message, null, error.status);
//     }
//     return prepareFailedResponse(error, "Failed to Fetch Prize Rservations");
//   }
// };

// const getPrizeReservationsByCampaignID = async (
//   shop: string,
//   campaignID: number,
// ) => {
//   try {
//     if (!shop) throw new HttpError("Unauthorized Access", 401);
//     if (!campaignID) throw new HttpError("Missing Campaign ID", 400);
//     const result = await db.prizeReservation.findMany({
//       where: { shop: shop, campaignID: campaignID, prize: { deletedAt: null } },
//       include: { prize: true },
//     });
//     const reservations = result.map((reservation) => ({
//       ...reservation,
//       orderAndPrizeID: Number(reservation.orderAndPrizeID),
//       prize: {
//         winningProbability: {
//           mode: reservation.prize.winningProbabilityMode,
//           value: reservation.prize.winningProbabilityValue,
//         },
//       },
//     }));
//     return prepareSuccessResponse(
//       reservations,
//       "Prize Rservations Fetched By Order ID Successfully",
//     );
//   } catch (error) {
//     if (error instanceof HttpError) {
//       return prepareFailedResponse(error.message, null, error.status);
//     }
//     return prepareFailedResponse(
//       error,
//       "Failed to Fetch Prize Rservations By Order ID",
//     );
//   }
// };

// const getPrizeReservationByPrizeID = async (
//   tx: Prisma.TransactionClient,
//   shop: string,
//   prizeID: number,
// ) => {
//   try {
//     if (!shop) throw new HttpError("Unauthorized Access", 401);
//     if (!prizeID) throw new HttpError("Missing prize ID", 400);
//     const reservation = await tx.prizeReservation.findFirst({
//       where: { shop: shop, prizeID: prizeID },
//       select: {
//         id: true,
//         orderAndPrizeID: true,
//         expiresAt: true,
//         claimed: true,
//       },
//     });
//     return prepareSuccessResponse(
//       reservation
//         ? {
//             ...reservation,
//             orderAndPrizeID: Number(reservation.orderAndPrizeID),
//           }
//         : null,
//       "Prize Rservation Fetched By Prize ID Successfully",
//     );
//   } catch (error) {
//     if (error instanceof HttpError) {
//       return prepareFailedResponse(error.message, null, error.status);
//     }
//     return prepareFailedResponse(
//       error,
//       "Failed to Fetch Prize Rservation By Prize ID",
//     );
//   }
// };

// const createPrizeReservation = async (
//   shop: string,
//   campaignID: number,
//   orderID: number,
//   prizeID: number,
//   claim?: boolean,
// ) => {
//   try {
//     if (!shop) throw new HttpError("Unauthorized Access", 401);
//     if (!campaignID) throw new HttpError("Missing Campaign ID", 400);
//     if (!orderID) throw new HttpError("Missing Order ID", 400);
//     if (!prizeID) throw new HttpError("Missing Prize ID", 400);
//     const reservation = await db.prizeReservation.create({
//       data: {
//         shop: shop,
//         campaignID: campaignID,
//         orderAndPrizeID: orderID,
//         prizeID: prizeID,
//         expiresAt: new Date(Date.now() + 0 * 60 * 1000), // 1 minute from now
//         claimed: claim ?? false,
//       },
//     });
//     return prepareSuccessResponse(
//       reservation
//         ? {
//             ...reservation,
//             orderAndPrizeID: Number(reservation.orderAndPrizeID),
//           }
//         : null,
//       "Prize Rservation Created Successfully",
//     );
//   } catch (error) {
//     if (error instanceof HttpError) {
//       return prepareFailedResponse(error.message, null, error.status);
//     }
//     return prepareFailedResponse(error, "Failed to Create Prize Rservation");
//   }
// };

// const deletePrizeReservation = async (
//   tx: Prisma.TransactionClient,
//   shop: string,
//   reservationID: number,
// ) => {
//   try {
//     if (!shop) throw new HttpError("Unauthorized Access", 401);
//     if (!reservationID) throw new HttpError("Missing reservation ID", 400);
//     await tx.prizeReservation.delete({
//       where: { id: reservationID, shop: shop },
//     });
//     return prepareSuccessResponse(
//       null,
//       "Prize Rservation Deleted Successfully",
//     );
//   } catch (error) {
//     if (error instanceof HttpError) {
//       return prepareFailedResponse(error.message, null, error.status);
//     }
//     return prepareFailedResponse(error, "Failed to Delete Prize Rservation");
//   }
// };

// const extendPrizeReservation = async (
//   shop: string,
//   reservationID: number,
// ) => {
//   try {
//     if (!shop) throw new HttpError("Unauthorized Access", 401);
//     if (!reservationID) throw new HttpError("Missing reservation ID", 400);
//     const reservation = await db.prizeReservation.update({
//       where: { id: reservationID, shop: shop },
//       data: {
//         expiresAt: new Date(Date.now() + 0 * 60 * 1000), // 1 minute from now
//       },
//     });
//     return prepareSuccessResponse(
//       reservation
//         ? {
//             ...reservation,
//             orderAndPrizeID: Number(reservation.orderAndPrizeID),
//           }
//         : null,
//       "Prize Rservation Extended Successfully",
//     );
//   } catch (error) {
//     if (error instanceof HttpError) {
//       return prepareFailedResponse(error.message, null, error.status);
//     }
//     return prepareFailedResponse(error, "Failed to Extend Prize Rservation");
//   }
// };

// const replacePrizeReservation = async (
//   shop: string,
//   reservationID: number,
//   orderID: number,
//   claim?: boolean,
// ) => {
//   try {
//     if (!shop) throw new HttpError("Unauthorized Access", 401);
//     if (!reservationID) throw new HttpError("Missing Reservation ID", 400);
//     if (!orderID) throw new HttpError("Missing Order ID", 400);
//     const updatedReservation = await db.prizeReservation.update({
//       where: { id: reservationID, shop: shop },
//       data: {
//         orderAndPrizeID: orderID,
//         expiresAt: new Date(Date.now() + 0 * 60 * 1000),
//         claimed: claim ?? false,
//       },
//     });
//     return prepareSuccessResponse(
//       updatedReservation
//         ? {
//             ...updatedReservation,
//             orderAndPrizeID: Number(updatedReservation.orderAndPrizeID),
//           }
//         : null,
//       "Prize Rservation Replaced Successfully",
//     );
//   } catch (error) {
//     if (error instanceof HttpError) {
//       return prepareFailedResponse(error.message, null, error.status);
//     }
//     return prepareFailedResponse(error, "Failed to Replaced Prize Rservation");
//   }
// };

// const getUnclaimedPrizeReservation = async (
//   shop: string,
//   campaignID: number,
// ) => {
//   try {
//     if (!shop) throw new HttpError("Unauthorized Access", 401);
//     if (!campaignID) throw new HttpError("Missing Campaign ID", 400);

//     const [reservations] = await resolveAll([
//       getPrizeReservationsByCampaignID(shop, campaignID),
//     ]);
//     if (reservations.error) throw new Error(reservations.error);

//     // 1. Remove claimed ones
//     const unclaimedReservations = reservations.data.filter(
//       (r: PrizeReservation) => !r.claimed,
//     );

//     // 2. Sort by lowest probability value
//     const sorted = unclaimedReservations.sort(
//       (a: { prize: IPrize }, b: { prize: IPrize }) =>
//         (a.prize?.winningProbability?.value ?? Infinity) -
//         (b.prize?.winningProbability?.value ?? Infinity),
//     );

//     // 3. Pick the lowest
//     const reservation: PrizeReservation | null = sorted[0] ?? null;

//     return prepareSuccessResponse(
//       reservation
//         ? {
//             ...reservation,
//             orderAndPrizeID: Number(reservation.orderAndPrizeID),
//           }
//         : null,
//       "Unclaimed Prize Reservation Fetched Successfully",
//     );
//   } catch (error) {
//     if (error instanceof HttpError) {
//       return prepareFailedResponse(error.message, null, error.status);
//     }
//     return prepareFailedResponse(
//       error,
//       "Failed to Fetch Unclaimed Prize Reservation",
//     );
//   }
// };

// const claimPrizeReservation = async (
//   tx: Prisma.TransactionClient,
//   shop: string,
//   reservationID: number,
// ) => {
//   try {
//     if (!shop) throw new HttpError("Unauthorized Access", 401);
//     if (!reservationID) throw new HttpError("Missing Reservation ID", 400);
//     const reservation = await tx.prizeReservation.update({
//       where: { id: reservationID, shop: shop },
//       data: { claimed: true },
//     });
//     return prepareSuccessResponse(
//       reservation
//         ? {
//             ...reservation,
//             orderAndPrizeID: Number(reservation.orderAndPrizeID),
//           }
//         : null,
//       "Prize Reservation Claimed Successfully",
//     );
//   } catch (error) {
//     if (error instanceof HttpError) {
//       return prepareFailedResponse(error.message, null, error.status);
//     }
//     return prepareFailedResponse(error, "Failed to Claim Prize Reservation");
//   }
// };

// const managePrizeReservationOnAdd = async (
//   ctx: string,
//   shop: string,
//   prizeID: number,
//   orderID: number,
//   campaignID: number,
// ) => {
//   try {
//     if (!shop) throw new HttpError("Unauthorized Access", 401);
//     if (!prizeID) throw new HttpError("Missing Prize ID", 400);
//     if (!orderID) throw new HttpError("Missing Order ID", 400);
//     if (!campaignID) throw new HttpError("Missing Campaign ID", 400);

//     const prize = await db.prize.findUnique({
//       where: { id: prizeID, deletedAt: null }
//     })

//     if (!prize) {
//       return prepareSuccessResponse(
//         {
//           success: false,
//           error: 404,
//         },
//         "Invalid Prize ID",
//       );
//     }

//     const campaign = await db.gamificationCampaign.findUnique({
//       where: { id: prize.campaignID }
//     })

//     if (campaign?.playCount && prize.winningProbabilityValue !== (campaign?.playCount+1)) {
//       return prepareSuccessResponse(
//         {
//           success: false,
//           error: 400,
//         },
//         "Credit Count Not Reached Yet",
//       );
//     }

//     const existingReservation = await unwrap<PrizeReservation>(
//       await getPrizeReservationByPrizeID(db, shop, prizeID),
//     );

//     // Step 1: No reservation — create and claim
//     if (!existingReservation) {
//       const created = await unwrap<PrizeReservation>(
//         await createPrizeReservation(
//           shop,
//           campaignID,
//           orderID,
//           prizeID,
//           true,
//         ),
//       );
//       const reservation = {
//         ...created,
//         orderAndPrizeID: Number(created.orderAndPrizeID),
//       };
//       const successMsg = "Prize Reservation Created and Claimed";
//       log(ctx, successMsg, reservation);
//       return prepareSuccessResponse(
//         {
//           success: true,
//           reservation,
//         },
//         successMsg,
//       );
//     }

//     const { id, orderAndPrizeID, expiresAt, claimed } = existingReservation;

//     // Step 2: Already claimed
//     if (claimed) {
//       const errMsg = "Prize Already Claimed";
//       log(ctx, errMsg, {
//         reservation: existingReservation,
//       });
//       return prepareSuccessResponse(
//         {
//           success: false,
//           prize: "claimed",
//         },
//         errMsg,
//       );
//     }

//     // Step 3: Same order → claim it
//     if (Number(orderAndPrizeID) === orderID) {
//       const reservation = await unwrap<PrizeReservation>(
//         await claimPrizeReservation(db, shop, id),
//       );
//       const successMsg = "Prize Claimed";
//       log(ctx, successMsg, { reservation });
//       return prepareSuccessResponse(
//         {
//           success: true,
//           reservation,
//         },
//         successMsg,
//       );
//     }

//     // Step 4: Expired → replace it
//     if (new Date(expiresAt) < new Date()) {
//       const result = await unwrap<PrizeReservation>(
//         await replacePrizeReservation(shop, id, orderID, true),
//       );
//       const successMsg = "Prize Reservation Replaced and Claimed";
//       const reservation = {
//         ...result,
//         orderAndPrizeID: Number(result.orderAndPrizeID),
//       };
//       log(ctx, successMsg, { reservation });
//       return prepareSuccessResponse(
//         {
//           success: true,
//           reservation,
//         },
//         successMsg,
//       );
//     }

//     // Step 5: Active reservation held by another order
//     const errMsg = "Prize Currently Reserved By Another Order";
//     log(ctx, errMsg, {
//       reservation: existingReservation,
//     });
//     return prepareSuccessResponse(
//       {
//         success: false,
//         prize: "reserved",
//         reservation: existingReservation
//       },
//       errMsg,
//     );
//   } catch (err) {
//     if (err instanceof HttpError) {
//       return prepareFailedResponse(err.message, null, err.status);
//     }
//     return prepareFailedResponse(err, "Failed to Manage Prize Reservation");
//   }
// };

// export {
//   getPrizeReservations,
//   getPrizeReservationsByCampaignID,
//   getPrizeReservationByPrizeID,
//   createPrizeReservation,
//   deletePrizeReservation,
//   extendPrizeReservation,
//   replacePrizeReservation,
//   getUnclaimedPrizeReservation,
//   claimPrizeReservation,
//   managePrizeReservationOnAdd
// };
