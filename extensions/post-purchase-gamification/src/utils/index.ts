export const extractAppUrl = (api: { extension: { scriptUrl: string } }) => {
  return api.extension.scriptUrl.split("/extensions/")[0];
}

export const gifMap: Record<number, string> = {
  1: "game_assets/treasure_box/treasure_box.gif",
  2: "game_assets/blind_box/blind_box.gif",
  3: "game_assets/3d_Box/3d_box.gif",
  4: "game_assets/scratch/scratch_game.gif",
  5: "game_assets/gachapon/final_desktop.webp"
};