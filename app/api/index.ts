import {
  getGamificationCampaigns,
  createGamificationCampaign,
  deleteGamificationCampaign,
  updateGamificationCampaign,
  getGamificationCampaignById,
  getActiveGamificationCampaign,
  checkGamificationCampaignExpiryStatus,
} from "./gamification-campaign.server";

import {
  startGameSession,
  getOrdersAndPrizes,
  createOrderAndPrize,
  getOrderAndPrizeByID,
  getOrderAndPrizeByToken,
  claimGamePrize,
  handlePrizeFullfilment,
  getOrdersAndPrizesByCampaignID,
  updateOrderStatus,
} from "./order-and-prize.server";

import {
  getOrderByID,
  getOrdersList,
  getAverageOrderValue,
  getRevenueDistribution,
  addFreeProductsToOrder,
} from "./order.server";

import {
  getShopDetails,
  appUsageRecordCreate,
  createWebhookSubscription,
  deleteWebhookSubscription,
  resolveUsageLineItem,
} from "./shopify/shopify.server";

import {
  getWidgetSettings,
  createWidgetSettings,
  updateWidgetSettings,
} from "./widget.server";

import {
  getReturningCustomerRate,
  getAverageCustomerLifetimeValue,
} from "./customer.server";

import { getProductsList } from "./product.server";
import { getCustomerGameData } from "./proxy.server";
import { getDashboardMetrics } from "./analytics.server";
import { deleteFiles, uploadFile } from "./file.server";
import {
  getPrizeByID,
  getPrizesByCampaignID,
} from "./prize.server";
import { initializeWebhooks } from "./webhooks.server";
import { getGameSession, createGameSession, getTotalGamePlays } from "./game-session.server";

// import {
//   createPrizeReservation,
//   deletePrizeReservation,
//   extendPrizeReservation,
//   getPrizeReservationsByCampaignID,
//   getPrizeReservationByPrizeID,
//   getPrizeReservations,
//   replacePrizeReservation,
//   getUnclaimedPrizeReservation,
//   claimPrizeReservation,
//   managePrizeReservationOnAdd,
// } from "./prize-reservation.server";

export {
  // Product
  getProductsList,

  // Gamification Campaign
  getGamificationCampaigns,
  getGamificationCampaignById,
  getActiveGamificationCampaign,
  createGamificationCampaign,
  updateGamificationCampaign,
  deleteGamificationCampaign,
  checkGamificationCampaignExpiryStatus,

  // Orders And Prizes
  getOrdersAndPrizes,
  createOrderAndPrize,
  getOrdersAndPrizesByCampaignID,
  claimGamePrize,
  getOrderAndPrizeByToken,
  getOrderAndPrizeByID,
  startGameSession,
  updateOrderStatus,
  handlePrizeFullfilment,

  // Prize
  getPrizeByID,
  getPrizesByCampaignID,

  // Prize Reservation
  // getPrizeReservations,
  // getPrizeReservationByPrizeID,
  // getPrizeReservationsByCampaignID,
  // createPrizeReservation,
  // deletePrizeReservation,
  // extendPrizeReservation,
  // replacePrizeReservation,
  // getUnclaimedPrizeReservation,
  // claimPrizeReservation,
  // managePrizeReservationOnAdd,

  // Game Session
  getGameSession,
  createGameSession,
  getTotalGamePlays,

  // File
  uploadFile,
  deleteFiles,

  // Order
  getOrderByID,
  getOrdersList,
  getRevenueDistribution,
  getAverageOrderValue,
  addFreeProductsToOrder,

  // Dashboard Analytics
  getDashboardMetrics,

  // Customer
  getReturningCustomerRate,
  getAverageCustomerLifetimeValue,

  // App Proxy
  getCustomerGameData,

  // Webhooks
  createWebhookSubscription,
  deleteWebhookSubscription,
  initializeWebhooks,

  // Billing
  appUsageRecordCreate,
  resolveUsageLineItem,

  // Shop
  getShopDetails,

  // Widget
  getWidgetSettings,
  createWidgetSettings,
  updateWidgetSettings,
};
