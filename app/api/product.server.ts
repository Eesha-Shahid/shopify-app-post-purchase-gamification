import { prepareFailedResponse, prepareSuccessResponse, resolveAll } from "app/utils";
import { authenticate } from "./shopify.server";
import { GET_PRODUCTS } from "./shopify/query";

const getProductList = async(request: Request): Promise<Response> => {
  const { admin } = await authenticate.admin(request);

  try {
    const [productsData] = await resolveAll([
      admin.graphql(GET_PRODUCTS, { variables: { first: 250 } }),
    ]);
  
    const products = productsData.data.products.nodes.map((product: any) => ({
      ...product,
      id: Number(String(product.id).split("/").pop()),
      url: product.featuredMedia?.preview?.image?.url,
    }));

    return prepareSuccessResponse(products, "Product List Fetched Successfully")
  } catch (error) {
    return prepareFailedResponse(error, "Failed to Fetch Product List Fetched Successfully")
  }
}

export {
  getProductList
}