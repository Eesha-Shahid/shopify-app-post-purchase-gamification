import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import { getActiveGamificationCampaign, getGamificationCampaignById } from "app/api";
import { IGamificationCampaign, IScopedResource } from "app/definitions/types";
import { getShopLanguage, translate } from "app/utils/i18n.server";
import { resolveAll } from "redis/utils";

interface CartLineItemInput {
  productID: string;
  variantID: string;
  quantity: number;
  linePrice: number; // cents
}

export interface ScopedCartProgress {
  creditPerAmount: number;
  maxCredit: number | null;
  scopedSubtotal: number; // dollars
  cartTotal: number; // dollars
  isScoped: boolean;
  scopeLabel: string | null;
}

const toProductGID = (id: string) => `gid://shopify/Product/${id}`;
const toVariantGID = (id: string) => `gid://shopify/ProductVariant/${id}`;

async function getProductCollectionMap(
  admin: AdminApiContext,
  productGIDs: string[],
): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (productGIDs.length === 0) return map;
  const response = await admin.graphql(
    `#graphql
    query GetProductCollections($ids: [ID!]!) {
      nodes(ids: $ids) {
        ... on Product {
          id
          collections(first: 50) { edges { node { id } } }
        }
      }
    }`,
    { variables: { ids: productGIDs } },
  );
  const body = await response.json();
  for (const node of body.data?.nodes ?? []) {
    if (!node) continue;
    map.set(
      node.id,
      (node.collections?.edges ?? []).map((e: { node: { id: string } }) => e.node.id),
    );
  }
  return map;
}

// Fills {scope} in the cart message, so it has to be in the same language.
function buildScopeLabel(
  resources: Pick<IScopedResource, "title" | "variantTitles">[],
  language: string,
): string {
  if (resources.length === 0) return translate(language, "cartProgress.scopeFallback");
  const titles = resources.map((r) =>
    r.variantTitles?.length ? `${r.title} (${r.variantTitles.join(", ")})` : r.title,
  );
  const [first, second] = titles;
  if (titles.length === 1) return first;
  if (titles.length === 2) return translate(language, "cartProgress.scopeTwo", { first, second });
  return translate(language, "cartProgress.scopeMore", { first, second, count: titles.length - 2 });
}

async function calculateScopedCartProgress(
  admin: AdminApiContext,
  shop: string,
  lineItems: CartLineItemInput[],
): Promise<ScopedCartProgress | null> {
  const [activeCampaign] = await resolveAll([getActiveGamificationCampaign(shop)]);
  if (activeCampaign.error) throw new Error(activeCampaign.error);
  if (!activeCampaign.data) return null;

  // getActiveGamificationCampaign is a lighter lookup used just to find
  // the active campaign's id — it doesn't carry scopedResources.
  const [fullCampaign] = await resolveAll([
    getGamificationCampaignById(shop, activeCampaign.data.id),
  ]);
  if (fullCampaign.error) throw new Error(fullCampaign.error);
  if (!fullCampaign.data) return null;

  const campaign = fullCampaign.data as IGamificationCampaign;
  const scopedResources = campaign.scopedResources;
  const scopeType = campaign.scopeType;
  const cartTotal = lineItems.reduce((sum, i) => sum + i.linePrice, 0) / 100;

  if (scopeType === "ALL") {
    return {
      creditPerAmount: campaign.creditPerAmount!,
      maxCredit: campaign.maxCredit ?? null,
      scopedSubtotal: cartTotal,
      cartTotal,
      isScoped: false,
      scopeLabel: null,
    };
  }

  if (!scopedResources || scopedResources.length === 0) {
    return {
      creditPerAmount: campaign.creditPerAmount!,
      maxCredit: campaign.maxCredit ?? null,
      scopedSubtotal: 0,
      cartTotal,
      isScoped: true,
      scopeLabel: buildScopeLabel([], await getShopLanguage(shop)),
    };
  }

  const scopedCollectionIDs = new Set(
    scopedResources.filter((r) => r.type === "COLLECTION").map((r) => r.id),
  );
  const scopedWholeProductIDs = new Set(
    scopedResources.filter((r) => r.type === "PRODUCT" && !r.variantIds?.length).map((r) => r.id),
  );
  const scopedVariantIDs = new Set(
    scopedResources
      .filter((r) => r.type === "PRODUCT" && r.variantIds?.length)
      .flatMap((r) => r.variantIds as string[]),
  );

  const collectionMap =
    scopedCollectionIDs.size > 0
      ? await getProductCollectionMap(
          admin,
          [...new Set(lineItems.map((i) => toProductGID(i.productID)))],
        )
      : new Map<string, string[]>();

  console.log("[cart-progress.server.ts] matching:", {
    scopeType,
    scopedWholeProductIDs: [...scopedWholeProductIDs],
    scopedVariantIDs: [...scopedVariantIDs],
    scopedCollectionIDs: [...scopedCollectionIDs],
    lineItems: lineItems.map((i) => ({
      productGID: toProductGID(i.productID),
      variantGID: toVariantGID(i.variantID),
      linePrice: i.linePrice,
    })),
  });

  let scopedSubtotal = 0;
  for (const item of lineItems) {
    const productGID = toProductGID(item.productID);
    const variantGID = toVariantGID(item.variantID);
    const itemCollections = collectionMap.get(productGID) ?? [];
    const matches =
      scopedWholeProductIDs.has(productGID) ||
      scopedVariantIDs.has(variantGID) ||
      itemCollections.some((id) => scopedCollectionIDs.has(id));
    if (matches) scopedSubtotal += item.linePrice / 100;
  }

  return {
    creditPerAmount: campaign.creditPerAmount!,
    maxCredit: campaign.maxCredit ?? null,
    scopedSubtotal,
    cartTotal,
    isScoped: true,
    scopeLabel: buildScopeLabel(scopedResources, await getShopLanguage(shop)),
  };
}

export {
  getProductCollectionMap,
  calculateScopedCartProgress
}