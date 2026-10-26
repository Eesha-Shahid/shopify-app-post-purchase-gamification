import db from "app/db.server";

export async function upsertThemeCompatibility(
  shop: string,
  data: { status: string; themeId: string | null; themeName: string | null },
) {
  return db.themeCompatibility.upsert({
    where: { shop },
    update: data,
    create: { shop, ...data },
  });
}

export async function getThemeCompatibility(shop: string) {
  return db.themeCompatibility.findUnique({ where: { shop } });
}