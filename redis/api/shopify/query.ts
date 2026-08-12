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
      totalPriceSet {
        shopMoney {
          amount
        }
      }
      subtotalPriceSet {
        shopMoney {
          amount
        }
      }
      totalRefundedSet {
        shopMoney {
          amount
          currencyCode
        }
      }
      netPaymentSet {
        shopMoney {
          amount
          currencyCode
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
