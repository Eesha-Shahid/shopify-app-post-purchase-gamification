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
  getOrderAndPrizeByID,
  getOrderAndPrizeByToken,
  claimGamePrize,
  handlePrizeFullfilment,
  getOrdersAndPrizesByCampaignID,
  buildGameVisualsPayload,
} from "./order-and-prize.server";

import {
  getOrderSummariesByIDs,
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
  isDevelopmentStore,
  getUsageRecordAmounts,
  upsertShopOnInstall,
  getHasSubscriptions,
  getDiscountByCode,
  createDiscountCode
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
  getCustomerHistoryMetrics,
} from "./customer.server";

import { getProductsList } from "./product.server";
import { getCustomerGameData } from "./proxy.server";
import { getDashboardMetrics } from "./analytics.server";
import { deleteFiles, uploadFile } from "./file.server";
import { getPrizeByID, getPrizesByCampaignID } from "./prize.server";
import { initializeWebhooks } from "./webhooks.server";
import { fetchKlaviyoAccountInfo, getValidAccessToken, postEventWithRetry, revokeKlaviyoToken, sendKlaviyoEvent, seedKlaviyoMetrics, getKlaviyoMetricIds, getFlowInstallStatus } from "./klaviyo.server";
import { calculateScopedCartProgress, getProductCollectionMap } from "./cart-progress.server";
import { getThemeCompatibility, upsertThemeCompatibility } from "./theme-compatibility.server";
import { generateWinnerCoupon } from "./coupon.server";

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
  getOrdersAndPrizesByCampaignID,
  claimGamePrize,
  getOrderAndPrizeByToken,
  getOrderAndPrizeByID,
  startGameSession,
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
  getOrderSummariesByIDs,
  getOrdersList,
  getCustomerDetails,
  getRevenueDistribution,
  getAverageOrderValue,
  addFreeProductsToOrder,

  // Discount Code
  generateWinnerCoupon,

  // Dashboard Analytics
  getDashboardMetrics,

  // Customer
  getCustomerHistoryMetrics,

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
  getUsageRecordAmounts,
  upsertShopOnInstall,
  getHasSubscriptions,
  createDiscountCode,
  getDiscountByCode,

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
  calculateScopedCartProgress,

  // Theme
  getThemeCompatibility,
  upsertThemeCompatibility
};
