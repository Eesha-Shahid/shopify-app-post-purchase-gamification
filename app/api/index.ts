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
  buildGameVisualsPayload,
} from "./order-and-prize.server";

import {
  getOrderByID,
  getOrdersList,
  getAverageOrderValue,
  getRevenueDistribution,
  addFreeProductsToOrder,
  getCustomerDetails
} from "./order.server";

import {
  getShopDetails,
  createWebhookSubscription,
  deleteWebhookSubscription,
  getShopFonts,
  setAppBackendUrlMetafield,
  getCurrentThemeId,
  isDevelopmentStore
} from "./shopify/shopify.server";

import {
  getWidgetSettings,
  createWidgetSettings,
  updateWidgetSettings,
} from "./widget.server";

import {
  getGameSession,
  createGameSession,
  getTotalGamePlays,
} from "./game-session.server";

import {
  getReturningCustomerRate,
  getAverageCustomerLifetimeValue,
} from "./customer.server";

import { getProductsList } from "./product.server";
import { getCustomerGameData } from "./proxy.server";
import { getDashboardMetrics } from "./analytics.server";
import { deleteFiles, uploadFile } from "./file.server";
import { getPrizeByID, getPrizesByCampaignID } from "./prize.server";
import { initializeWebhooks } from "./webhooks.server";
import { fetchKlaviyoAccountInfo, getValidAccessToken, postEventWithRetry, revokeKlaviyoToken, sendKlaviyoEvent, seedKlaviyoMetrics, getKlaviyoMetricIds, getFlowInstallStatus } from "./klaviyo.server";
import { calculateScopedCartProgress, getProductCollectionMap } from "./cart-progress.server";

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
  buildGameVisualsPayload,

  // Prize
  getPrizeByID,
  getPrizesByCampaignID,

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
  getCustomerDetails,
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

  // Shop
  getShopDetails,
  getShopFonts,
  setAppBackendUrlMetafield,
  getCurrentThemeId,
  isDevelopmentStore,

  // Widget
  getWidgetSettings,
  createWidgetSettings,
  updateWidgetSettings,

  // Klaviyo
  fetchKlaviyoAccountInfo,
  getValidAccessToken,
  revokeKlaviyoToken,
  postEventWithRetry,
  sendKlaviyoEvent,
  seedKlaviyoMetrics,
  getKlaviyoMetricIds,
  getFlowInstallStatus,

  // Cart Progress
  getProductCollectionMap,
  calculateScopedCartProgress
};
