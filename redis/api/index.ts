import { addFreeProductsToOrder, getOrderByID, getOrderByIDCached } from "./shopify/order.server";
import { addPrizeNoteToOrder } from "./shopify/prize.server";
import {
  sendCustomPrizeMessage,
  sendDiscountCode,
  sendGamificationCampaignLink,
  sendSupportRequest,
} from "./resend/resend.server";

export {
  // Order
  getOrderByID,
  getOrderByIDCached,
  addFreeProductsToOrder,

  // Prize
  addPrizeNoteToOrder,

  // Resend
  sendCustomPrizeMessage,
  sendDiscountCode,
  sendGamificationCampaignLink,
  sendSupportRequest
};
