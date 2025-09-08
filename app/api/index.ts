import { deleteFiles, uploadFile } from "./file.server";

import {
  createGamificationCampaign,
  deleteGamificationCampaign,
  getActiveGamificationCampaign,
  getGamificationCampaignById,
  getGamificationCampaigns,
  updateGamificationCampaign,
} from "./gamification-campaign";

import {
  createOrderAndPrize,
  getOrdersAndPrizesByCampaignID,
  updateOrderAndPrize,
} from "./order-and-prize";
import { getOrderByID } from "./order.server";

import { getProductList } from "./product.server";

export {
  // Product
  getProductList,

  // Gamification Campaign
  getGamificationCampaigns,
  getGamificationCampaignById,
  getActiveGamificationCampaign,
  createGamificationCampaign,
  updateGamificationCampaign,
  deleteGamificationCampaign,

  // Orders And Prizes
  createOrderAndPrize,
  getOrdersAndPrizesByCampaignID,
  updateOrderAndPrize,

  // File
  uploadFile,
  deleteFiles,

  // Order
  getOrderByID
};
