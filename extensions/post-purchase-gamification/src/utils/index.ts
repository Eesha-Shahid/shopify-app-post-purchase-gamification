export const extractAppUrl = (api: { extension: { scriptUrl: string } }) => {
  return api.extension.scriptUrl.split("/extensions/")[0];
}

// NOTE: Deprecated, now using videoMap instead of gifMap for better performance and quality.
export const gifMap: Record<number, string> = {
  1: "game_assets/treasure_box/treasure_box.gif",
  2: "game_assets/blind_box/blind_box.gif",
  3: "game_assets/3d_Box/3d_box.gif",
  4: "game_assets/scratch/scratch_game.gif",
  5: "game_assets/gachapon/gachapon.gif"
};

export const videoMap: Record<number, string> = {
  1: "game_assets/treasure_box/treasure_box3.mp4",
  2: "game_assets/blind_box/mystery_box.mp4",
  3: "game_assets/3d_Box/3D Box Game GIF.mp4",
  4: "game_assets/scratch/scratch2.mp4",
  5: "game_assets/gachapon/gachapon2.mp4"
};