import {
  getGamificationCampaigns,
  createGamificationCampaign,
  deleteGamificationCampaign,
  updateGamificationCampaign,
  getGamificationCampaignById,
  getActiveGamificationCampaign,
} from "./gamification-campaign.server";

import {
  startGameSession,
  getOrdersAndPrizes,
  createOrderAndPrize,
  getOrderAndPrizeByID,
  getOrderAndPrizeByToken,
  addPrizeToOrderAndPrize,
  getOrdersAndPrizesByCampaignID,
  updateOrderStatus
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
  updateOrderNote,
  getOrderNote,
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

import {
  sendSupportRequest,
  sendGamificationCampaignLink,
} from "./resend/resend.server";

import { getProductsList } from "./product.server";
import { getCustomerGameData } from "./proxy.server";
import { getDashboardMetrics } from "./analytics.server";
import { deleteFiles, uploadFile } from "./file.server";
import { addPrizeNoteToOrder, addPrizeToOrder, generatePrize, getPrizeByID } from "./prize.server";
import { initializeWebhooks } from "./webhooks.server";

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

  // Orders And Prizes
  getOrdersAndPrizes,
  createOrderAndPrize,
  getOrdersAndPrizesByCampaignID,
  addPrizeToOrderAndPrize,
  getOrderAndPrizeByToken,
  getOrderAndPrizeByID,
  startGameSession,
  updateOrderStatus,

  // Prize
  getPrizeByID,
  addPrizeToOrder,
  addPrizeNoteToOrder,
  generatePrize,

  // File
  uploadFile,
  deleteFiles,

  // Order
  getOrderByID,
  getOrdersList,
  getRevenueDistribution,
  getAverageOrderValue,
  addFreeProductsToOrder,
  getOrderNote,
  updateOrderNote,

  // Resend
  sendGamificationCampaignLink,
  sendSupportRequest,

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

  // Shop
  getShopDetails,

  // Widget
  getWidgetSettings,
  createWidgetSettings,
  updateWidgetSettings,
};
