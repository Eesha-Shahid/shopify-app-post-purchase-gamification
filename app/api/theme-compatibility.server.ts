import db from "app/db.server";

export async function upsertThemeCompatibility(
  shop: string,
  themeId: string,
  data: { status: string; themeName: string | null },
) {
  return db.themeCompatibility.upsert({
    where: { shop_themeId: { shop, themeId } },
    update: data,
    create: { shop, themeId, ...data },
  });
}

export async function getThemeCompatibility(shop: string, themeId: string) {
  return db.themeCompatibility.findUnique({ where: { shop_themeId: { shop, themeId } } });
}