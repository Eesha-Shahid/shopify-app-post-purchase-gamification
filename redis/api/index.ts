import {
  addFreeProductsToOrder,
  getOrderByID,
  getOrderByIDCached,
} from "./shopify/order.server";
import { addPrizeNoteToOrder } from "./shopify/prize.server";
import {
  sendCustomPrizeMessage,
  sendDiscountCode,
  sendGamificationCampaignLink,
  sendSupportRequest,
} from "./resend/resend.server";
import { createOrderAndPrize } from "./shopify/order-and-prize.server";
import {
  appUsageRecordCreate,
  resolveUsageLineItem,
} from "./shopify/billing.server";
import {
  getActiveGamificationCampaign,
  getGamificationCampaigns,
} from "./shopify/campaign.server";

export {
  // Order
  getOrderByID,
  getOrderByIDCached,
  addFreeProductsToOrder,

  // Prize
  addPrizeNoteToOrder,

  // Billing
  appUsageRecordCreate,
  resolveUsageLineItem,

  // Order And Prize
  createOrderAndPrize,

  // Campaign
  getGamificationCampaigns,
  getActiveGamificationCampaign,

  // Resend
  sendCustomPrizeMessage,
  sendDiscountCode,
  sendGamificationCampaignLink,
  sendSupportRequest,
};
