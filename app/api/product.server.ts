import {
  prepareFailedResponse,
  prepareSuccessResponse,
  resolveAll,
} from "app/utils";
import { GET_PRODUCTS_LIST } from "./shopify/query";
import { IProductVariant } from "app/definitions/types";
import { AdminApiContext } from "@shopify/shopify-app-react-router/server";
interface IProduct {
  status: string;
  title: string;
  featuredMedia: { preview: { image: { url: string } } };
  variants: { nodes: IProductVariant[] };
}

const getProductsList = async (admin: AdminApiContext): Promise<Response> => {
  try {
    let hasNextPage = true;
    let endCursor: string | null = null;
    const allProducts: IProduct[] = [];

    while (hasNextPage) {
      const [response] = await resolveAll([
        admin.graphql(GET_PRODUCTS_LIST, {
          variables: { first: 250, after: endCursor },
        }),
      ]);
      if (response.error) throw new Error(response.error);

      const { nodes, pageInfo } = response.data.products;
      allProducts.push(...nodes.map((node: IProduct) => node));

      hasNextPage = pageInfo.hasNextPage;
      endCursor = pageInfo.endCursor;
    }

    const products = allProducts
      .filter(
        (product) =>
          product.status === "ACTIVE" || product.status === "UNLISTED",
      )
      .flatMap(
        (product: {
          title: string;
          featuredMedia: { preview: { image: { url: string } } };
          variants: { nodes: IProductVariant[] };
        }) =>
          (product.variants?.nodes ?? []).map((variant: IProductVariant) => ({
            ...variant,
            title: variant.displayName?.replace(/ - Default Title$/, "") ?? product.title,
            id: Number(String(variant.id).split("/").pop()),
            url:
              variant.media?.nodes?.[0]?.preview.image?.url ??
              product.featuredMedia?.preview?.image?.url,
          })),
      );

    return prepareSuccessResponse(
      products,
      "Product List Fetched Successfully",
    );
  } catch (error) {
    return prepareFailedResponse(
      error,
      "Failed to Fetch Product List Fetched Successfully",
    );
  }
};

export { getProductsList };
