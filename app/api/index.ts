import { deleteFiles, uploadFile } from "./file.server";
import { createGamificationCampaign, deleteGamificationCampaign, getGamificationCampaignById, getGamificationCampaigns, updateGamificationCampaign } from "./gamification-campaign";
import { getProductList } from "./product.server";

export {
  // Product
  getProductList,

  // Gamification Campaign
  getGamificationCampaigns,
  getGamificationCampaignById,
  createGamificationCampaign,
  updateGamificationCampaign,
  deleteGamificationCampaign,

  // File
  uploadFile,
  deleteFiles
}