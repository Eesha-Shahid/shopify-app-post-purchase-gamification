import {
  getOrderByID,
  getOrderByIDCached,
  addFreeProductsToOrder,
  getOrderLineItemsByID,
} from "./shopify/order.server";

import {
  sendDiscountCode,
  sendSupportRequest,
  sendCustomPrizeMessage,
  sendGamificationCampaignLink,
} from "./resend/resend.server";

import {
  appCreditCreate,
  appUsageRecordCreate,
  resolveUsageLineItem,
} from "./shopify/billing.server";

import {
  getGamificationCampaigns,
  getActiveGamificationCampaign,
} from "./shopify/campaign.server";

import {
  createOrderAndPrize,
  createInternalTestOrder,
  createOrderAndPrizeFallback,
} from "./shopify/order-and-prize.server";

import { addPrizeNoteToOrder } from "./shopify/prize.server";

export {
  // Order
  getOrderByID,
  getOrderByIDCached,
  addFreeProductsToOrder,
  getOrderLineItemsByID,

  // Prize
  addPrizeNoteToOrder,

  // Billing
  appUsageRecordCreate,
  appCreditCreate,
  resolveUsageLineItem,

  // Order And Prize
  createOrderAndPrize,
  createOrderAndPrizeFallback,
  createInternalTestOrder,

  // Campaign
  getGamificationCampaigns,
  getActiveGamificationCampaign,

  // Resend
  sendDiscountCode,
  sendSupportRequest,
  sendCustomPrizeMessage,
  sendGamificationCampaignLink,
};
