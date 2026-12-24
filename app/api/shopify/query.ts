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

export const SHOP_SHOW = `
  query ShopShow {
    shop {
      alerts {
        action {
          title
          url
        }
        description
      }
      billingAddress {
        firstName
        lastName
        address1
        address2
        city
        company
        country
        countryCodeV2
        latitude
        longitude
        phone
        province
        provinceCode
        zip
      }
      checkoutApiSupported
      contactEmail
      createdAt
      currencyCode
      currencyFormats {
        moneyFormat
        moneyInEmailsFormat
        moneyWithCurrencyFormat
        moneyWithCurrencyInEmailsFormat
      }
      customerAccounts
      description
      email
      enabledPresentmentCurrencies
      fulfillmentServices {
        handle
        serviceName
      }
      ianaTimezone
      id
      marketingSmsConsentEnabledAtCheckout
      myshopifyDomain
      name
      paymentSettings {
        supportedDigitalWallets
      }
      plan {
        displayName
        partnerDevelopment
        shopifyPlus
      }
      primaryDomain {
        host
        id
      }
      productTypes(first: 250) {
        edges {
          node
        }
      }
      setupRequired
      shipsToCountries
      taxesIncluded
      taxShipping
      timezoneAbbreviation
      transactionalSmsDisabled
      updatedAt
      url
      weightUnit
    }
  }`;

export const GET_PRODUCTS_LIST = `
  query GetProducts($first: Int!, $after: String) {
    products(first: $first, after: $after) {
      nodes {
        id
        title
        status
        onlineStorePreviewUrl
        vendor
        variants(first: 10) {
          nodes {
            id
            displayName
            media(first: 10) {
              nodes {
                preview {
                  image {
                    url
                  }
                }
              }
            }
            title
            image {
              url
            }
          }
        }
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

// Only the fields the Orders & Prizes table shows, for many orders at once.
export const GET_ORDER_SUMMARIES = `#graphql
  query OrderSummaries($ids: [ID!]!) {
    nodes(ids: $ids) {
      ... on Order {
        id
        customer {
          displayName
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
          }
        }
        refunds {
          refundLineItems(first: 250) {
            edges {
              node {
                subtotalSet { shopMoney { amount } }
              }
            }
          }
        }
      }
    }
  }
`;

export const GET_ORDERS_LIST = (
  endCursor?: string | null,
  startDate?: string,
  endDate?: string,
  inUTC = false,
) => {
  const after = endCursor ? `, after: "${endCursor}"` : "";

  const filters: string[] = [];
  // Without quotes, Shopify ignores the time and reads the date as a day in the
  // store's own time zone. The merchant dashboard still relies on that.
  const quote = inUTC ? "'" : "";
  if (startDate) filters.push(`created_at:>=${quote}${startDate}T00:00:00Z${quote}`);
  if (endDate) filters.push(`created_at:<=${quote}${endDate}T23:59:59Z${quote}`);

  // Leave out test orders, as Shopify's own sales reports do.
  filters.push("-test:true");

  const query = filters.length ? `, query: "${filters.join(" AND ")}"` : "";

  return `
    query {
      orders(first: 250${after}${query}) {
        edges {
          cursor
          node {
            id
            name
            number
            createdAt
            customer {
              id
              displayName
              defaultEmailAddress {
                emailAddress
              }
            }
            currentTotalPriceSet {
              shopMoney {
                amount
              }
            }
            originalTotalPriceSet {
              shopMoney {
                amount
              }
            }
            lineItems(first: 250) {
              nodes {
                quantity
                originalUnitPriceSet {
                  shopMoney {
                    amount
                  }
                }
                discountAllocations {
                  allocatedAmountSet {
                    shopMoney {
                      amount
                      currencyCode
                    }
                  }
                }
              }
            }
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }`;
};

export const GET_CUSTOMER_ORDER_HISTORY = `#graphql
  query CustomerOrderHistory($cursor: String, $query: String) {
    orders(first: 250, after: $cursor, query: $query) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        createdAt
        customer {
          id
        }
        totalPriceSet {
          shopMoney {
            amount
          }
        }
      }
    }
  }`;

export const GET_WEBHOOK_SUBSCRIPTIONS = `
  query {
    webhookSubscriptions(first: 10) {
      nodes {
        id
        topic
        endpoint {
          __typename
          ... on WebhookHttpEndpoint {
            callbackUrl
          }
          ... on WebhookEventBridgeEndpoint {
            arn
          }
          ... on WebhookPubSubEndpoint {
            pubSubProject
            pubSubTopic
          }
        }
      }
    }
  }
`;

const USAGE_RECORDS_PAGE = `
  usageRecords(first: 250, after: $usageRecordsAfter, reverse: true) {
    nodes {
      createdAt
      price {
        amount
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
`;

// Every subscription, each with its newest usage records.
export const GET_APP_USAGE_RECORDS = `
  query AppUsageRecordsForShop(
    $subscriptionsAfter: String
    $usageRecordsAfter: String
  ) {
    currentAppInstallation {
      allSubscriptions(first: 250, after: $subscriptionsAfter) {
        nodes {
          id
          test
          lineItems {
            ${USAGE_RECORDS_PAGE}
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  }
`;

// The next (older) page of one subscription's usage records.
export const GET_SUBSCRIPTION_USAGE_RECORDS = `
  query SubscriptionUsageRecords($id: ID!, $usageRecordsAfter: String) {
    node(id: $id) {
      ... on AppSubscription {
        lineItems {
          ${USAGE_RECORDS_PAGE}
        }
      }
    }
  }
`;

export const GET_THEME_FONTS = `
  query getActiveThemeFonts {
    themes(first: 1, roles: [MAIN]) {
      nodes {
        id
        files(filenames: ["config/settings_data.json"]) {
          nodes {
            body {
              ... on OnlineStoreThemeFileBodyText {
                content
              }
            }
          }
        }
      }
    }
  }
`;

export const GET_UPLOADED_FONT_FILES = `
  query getUploadedFontFiles($first: Int!) {
    files(first: $first, query: "media_type:GENERIC_FILE") {
      nodes {
        ... on GenericFile {
          id
          alt
          url
          mimeType
        }
      }
    }
  }
`;

export const GET_USAGE_RECORD_AMOUNTS = `#graphql
  query GetUsageRecordAmounts($ids: [ID!]!) {
    nodes(ids: $ids) {
      id
      ... on AppUsageRecord {
        price {
          amount
          currencyCode
        }
      }
    }
  }`;

export const COUNT_ORDERS = `#graphql
  query CountOrders($query: String!, $limit: Int) {
    shop {
      currencyCode
    }
    ordersCount(query: $query, limit: $limit) {
      count
      precision
    }
  }`;

export const GET_ORDER_TOTALS = `#graphql
  query GetOrderTotals($query: String!, $first: Int!, $after: String) {
    orders(first: $first, after: $after, query: $query) {
      nodes {
        createdAt
        originalTotalPriceSet {
          shopMoney {
            amount
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }`;

export const HAS_SELLING_PLAN_GROUPS = `#graphql
  query HasSellingPlanGroups {
    sellingPlanGroups(first: 1, query: "app_id:ALL category:SUBSCRIPTION") {
      nodes {
        id
      }
    }
  }`;

export const DISCOUNT_CODE_BY_CODE = `#graphql
  query discountCodeByCode($code: String!) {
    codeDiscountNodeByCode(code: $code) {
      id
    }
  }`
;
