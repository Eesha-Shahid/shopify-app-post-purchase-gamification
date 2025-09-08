export const GET_PRODUCTS = `
  query GetProducts($first: Int!) {
    products(first: $first) {
      nodes {
        id
        title
        onlineStorePreviewUrl
        vendor
        featuredMedia {
          preview {
            image {
              url
            }
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

export const GET_FILE = (fileID: string) => `
  query GetFile {
    node(id: "${fileID}") {
      ... on MediaImage {
        id
        status
        image {
          url
        }
      }
      ... on Model3d {
        id
        status
        originalSource {
          url
        }
      } 
    }
  }
`;

export const GET_ORDER = (orderID: number) => `#graphql
  query {
    order(id: "gid://shopify/Order/${orderID}") {
      id
      name
      app {
        id
      }
      customer {
        id
        displayName
      }
      billingAddress {
        name
      }
      shippingAddress {
        name
      }
      totalPriceSet {
        presentmentMoney {
          amount
        }
      }
    }
  }
`;
