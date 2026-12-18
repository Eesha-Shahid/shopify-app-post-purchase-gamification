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
        id
        totalRefundedSet { shopMoney { amount } }
        transactions(first: 10) {
          edges {
            node {
              gateway
              status
            }
          }
        }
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
        orderAdjustments(first: 50) {
          edges {
            node {
              amountSet { shopMoney { amount } }
            }
          }
        }
      }
    }
  }
`;

export const GET_ORDER_TRANSACTIONS = `
  query GetOrderTransactions($id: ID!) {
    order(id: $id) {
      transactions {
        gateway
        kind
        status
        amountSet { shopMoney { amount } }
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
      plan {
        partnerDevelopment
      }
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

export const GET_ORDER_LINE_ITEMS = `#graphql
  query GetOrderLineItems($id: ID!) {
    order(id: $id) {
      id
      totalOutstandingSet { shopMoney { amount } }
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
            discountAllocations {
              allocatedAmountSet {
                shopMoney { amount }
                presentmentMoney { amount }
              }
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
      sourceName
      checkoutToken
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
      transactions {
        gateway
        status
      }
    }
  }
`;

export const AWARD_APP_CREDIT = `#graphql
  mutation AwardAppCredit(
    $appId: ID!
    $shopId: ID!
    $amount: MoneyInput!
    $description: String!
    $test: Boolean
  ) {
    appCreditCreate(
      appId: $appId
      shopId: $shopId
      amount: $amount
      description: $description
      test: $test
    ) {
      appCredit {
        id
        name
        test
      }
      userErrors {
        field
        message
      }
    }
  }
`;

// Resolves a myshopify domain to its Partner API shop GID.
export const FIND_PARTNER_SHOP_ID = `#graphql
  query FindPartnerShopId($appId: ID!, $after: String) {
    app(id: $appId) {
      events(first: 100, after: $after) {
        edges {
          cursor
          node {
            shop {
              id
              myshopifyDomain
            }
          }
        }
        pageInfo {
          hasNextPage
        }
      }
    }
  }
`;

export const GET_ACTIVE_SUBSCRIPTION = `#graphql
  query GetActiveSubscription($appId: ID!, $shopId: ID!) {
    activeSubscription(appId: $appId, shopId: $shopId) {
      billingPeriod
      cancelAtEndOfCycle
      trialEndsAt
      legacySubscriptionId
      currentBillingCycle {
        startTime
      }
      items {
        handle
      }
    }
  }
`;

export const GET_ACTIVE_APP_SUBSCRIPTIONS = `#graphql
  query GetActiveAppSubscriptions {
    currentAppInstallation {
      activeSubscriptions {
        id
        test
        status
      }
    }
  }
`;