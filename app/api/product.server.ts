import { prepareFailedResponse, prepareSuccessResponse, resolveAll } from "app/utils";
import { authenticate } from "../shopify.server";
import { GET_PRODUCTS_LIST } from "./shopify/query";
import { IProductVariant } from "app/definitions/types";

const getProductsList = async(request: Request): Promise<Response> => {
  const { admin } = await authenticate.admin(request);

  try {
    let hasNextPage = true;
    let endCursor: string | null = null;
    const allProducts: any[] = [];

    while (hasNextPage) {
      const [response] = await resolveAll([
        admin.graphql(GET_PRODUCTS_LIST, { variables: { first: 250, after: endCursor } }),
      ]);
      if (response.error) throw new Error(response.error);

      const { nodes, pageInfo } = response.data.products;
      allProducts.push(...nodes.map((node: any) => node));

      hasNextPage = pageInfo.hasNextPage;
      endCursor = pageInfo.endCursor;
    }
  
    const products = allProducts.flatMap(
      (product: { 
        title: string, 
        featuredMedia: { preview: { image: { url: string } } },
        variants: { nodes: IProductVariant[] } 
      }) =>
        (product.variants?.nodes ?? []).map((variant: IProductVariant) => ({
          ...variant,
          title: variant.displayName,
          id: Number(String(variant.id).split("/").pop()),
          url: variant.media?.nodes?.[0]?.preview.image?.url ?? product.featuredMedia?.preview?.image?.url
        }))
    );

    return prepareSuccessResponse(products, "Product List Fetched Successfully")
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Product List Fetched Successfully")
  }
}

export {
  getProductsList
}