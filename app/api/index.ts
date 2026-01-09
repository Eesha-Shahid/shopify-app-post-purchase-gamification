import {
  createGamificationCampaign,
  deleteGamificationCampaign,
  getActiveGamificationCampaign,
  getGamificationCampaignById,
  getGamificationCampaigns,
  updateGamificationCampaign,
} from "./gamification-campaign.server";

import {
  createOrderAndPrize,
  getOrderAndPrizeByID,
  getOrderAndPrizeByToken,
  getOrdersAndPrizesByCampaignID,
  startGameSession,
  addPrizeToOrderAndPrize,
  getOrdersAndPrizes,
} from "./order-and-prize.server";

import {
  getOrderByID,
  getOrdersList,
  getAverageOrderValue,
  getAdditionalRevenue,
  addFreeProductsToOrder,
} from "./order.server";

import {
  getReturningCustomerRate,
  getAverageCustomerLifetimeValue,
} from "./customer.server";

import {
  appUsageRecordCreate,
  createWebhookSubscription,
  deleteWebhookSubscription,
  getShopDetails,
} from "./shopify/shopify.server";

import { getDashboardMetrics } from "./analytics.server";
import { deleteFiles, uploadFile } from "./file.server";
import { getProductsList } from "./product.server";
import { addPrizeToOrder, getPrizeByID } from "./prize.server";
import { sendGamificationCampaignLink } from "./resend/resend.server";
import { getCustomerGameData } from "./proxy.server";
import { getWidgetSettings, createWidgetSettings, updateWidgetSettings } from "./widget.server";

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

  // Prize
  getPrizeByID,
  addPrizeToOrder,

  // File
  uploadFile,
  deleteFiles,

  // Order
  getOrderByID,
  getOrdersList,
  getAdditionalRevenue,
  getAverageOrderValue,
  addFreeProductsToOrder,

  // Resend
  sendGamificationCampaignLink,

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

  // Billing
  appUsageRecordCreate,

  // Shop
  getShopDetails,

  // Widget
  getWidgetSettings,
  createWidgetSettings,
  updateWidgetSettings
};
