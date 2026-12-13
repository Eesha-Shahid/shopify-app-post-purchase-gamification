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
) => {
  const after = endCursor ? `, after: "${endCursor}"` : "";

  const filters: string[] = [];
  if (startDate) filters.push(`created_at:>=${startDate}T00:00:00Z`);
  if (endDate) filters.push(`created_at:<=${endDate}T23:59:59Z`);

  // Production analytics should reflect real customer orders only.
  // Staging/dev stores only ever produce test orders
  filters.push(process.env.NODE_ENV === "production" ? "-test:true" : "test:true");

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

export const GET_CUSTOMER_ORDERS_TOTALS = `#graphql
  query CustomerOrdersTotals($customerID: ID!, $cursor: String, $query: String) {
    customer(id: $customerID) {
      id
      firstName
      lastName
      email
      createdAt
      updatedAt
      note
      lifetimeDuration
      orders(first: 100, after: $cursor, sortKey: PROCESSED_AT, query: $query) {
        pageInfo {
          hasNextPage
          endCursor
        }
        edges {
          node {
            id
            number
            createdAt
            totalPriceSet {
              shopMoney {
                amount
                currencyCode
              }
            }
          }
        }
      }
    }
  }`;

// Only the fields the analytics sync needs from a shop's whole order history:
// who ordered, when, and for how much. Kept deliberately small (no line items)
// because the sync pages through every order the shop has ever had.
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

export const GET_APP_USAGE_RECORDS = `
  query AppUsageRecordsForShop(
    $subscriptionsFirst: Int!
    $subscriptionsAfter: String
    $usageRecordsFirst: Int!
  ) {
    currentAppInstallation {
      allSubscriptions(first: $subscriptionsFirst, after: $subscriptionsAfter) {
        edges {
          node {
            id
            status
            test
            lineItems {
              id
              usageRecords(first: $usageRecordsFirst) {
                edges {
                  node {
                    id
                    description
                    createdAt
                    price {
                      amount
                      currencyCode
                    }
                  }
                }
                pageInfo {
                  hasNextPage
                  endCursor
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