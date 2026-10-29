export const GET_ORDER = `
  query GetOrder($id: ID!) {
    order(id: $id) {
      id
      name
      note
      customer {
        displayName
        defaultEmailAddress {
          emailAddress
        }
        defaultPhoneNumber {
          phoneNumber
        }
      }
      totalPriceSet { shopMoney { amount } }
      subtotalPriceSet { shopMoney { amount } }
      totalRefundedSet { shopMoney { amount currencyCode } }
      netPaymentSet { shopMoney { amount currencyCode } }
      lineItems(first: 250) {
        edges {
          node {
            id
            quantity
            originalTotalSet { shopMoney { amount } }
            discountedTotalSet { shopMoney { amount } }
            variant {
              id
            }
            product {
              id
              collections(first: 50) {
                edges { node { id } }
              }
            }
          }
        }
      }
      refunds {
        totalRefundedSet { shopMoney { amount } }
        refundShippingLines(first: 50) {
          edges {
            node {
              subtotalAmountSet { shopMoney { amount } }
            }
          }
        }
        refundLineItems(first: 250) {
          edges {
            node {
              lineItem { id }
              subtotalSet { shopMoney { amount } }
            }
          }
        }
      }
    }
  }
`;

export const SHOP_SHOW = `
  query ShopShow {
    shop {
      id
      name
      url
      ianaTimezone
      myshopifyDomain
    }
  }`;


export const GET_CURRENT_APP = `
  query {
    currentAppInstallation {
      id
      activeSubscriptions {
        lineItems {
          id
          plan {
            pricingDetails {
              __typename
              ... on AppUsagePricing {
                cappedAmount { amount currencyCode }
              }
            }
          }
          usageRecords (first:20) {
            nodes {
              id
              description
              price {
                amount
                currencyCode
              }
            } 
          }
        }
      }
    }
  }
`;

export const GER_ORDER_LINE_ITEMS = `#graphql
  query GetOrderLineItems($id: ID!) {
    order(id: $id) {
      id
      lineItems(first: 250) {
        edges {
          node {
            id
            title
            variantTitle
            product {
              id
              collections(first: 50) {
                edges { node { id } }
              }
            }
            variant { id }
            quantity
            currentQuantity
            originalTotalSet {
              shopMoney { amount currencyCode }
              presentmentMoney { amount currencyCode }
            }
            discountedTotalSet {
              shopMoney { amount currencyCode }
              presentmentMoney { amount currencyCode }
            }
          }
        }
      }
    }
  }`;

export const GET_ORDER_DETAILS_FOR_CREDIT_FALLBACK = `#graphql
  query GetOrderDetailsForCreditFallback($id: ID!) {
    order(id: $id) {
      name
      customer {
        id
        displayName
        defaultEmailAddress { emailAddress }
      }
      billingAddress { name }
      subtotalPriceSet {
        shopMoney { amount currencyCode }
        presentmentMoney { amount currencyCode }
      }
    }
  }
`;