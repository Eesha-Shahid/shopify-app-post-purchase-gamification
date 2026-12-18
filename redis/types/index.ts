import {
  IOrderLineItem,
  IOrderRefundedLineItem,
  ShopContext,
} from "app/definitions/types";
import { OrderStatus } from "redis/constants/enum";

export type EmailData = {
  to: string;
  subject: string;
  html: string;
  replyTo?: string | string[];
  from?: string;
};

export type ContactInfo = {
  name: string;
  email: string;
};

export interface Recipient extends ContactInfo {}
export interface Sender extends Pick<ContactInfo, "name"> {}

export type DiscountCodePrize = {
  discountCode: string;
  message?: string;
};

export type CustomPrize = {
  name: string;
  message?: string;
  image?: string;
};

export type EmailJobData =
  | {
      type: "discount_code";
      context: ShopContext & { name: string };
      orderID: number;
      prize: DiscountCodePrize;
      sender: Sender;
    }
  | {
      type: "custom_prize";
      context: ShopContext & { name: string };
      orderID: number;
      prize: CustomPrize;
      sender: Sender;
    }
  | {
      type: "gamification-link";
      name: string;
      shop?: string;
      recipient: Recipient;
      sender: Sender;
      link: string;
    }
  | {
      type: "support-request";
      shop: string;
      sender: Recipient;
      phone: string;
      message: string;
    };

export type JobData = {
  context: ShopContext;
  orderID: number;
};

export interface NoteJobData extends JobData {}
export interface CartJobData extends JobData {
  products: number[];
}

export type OrderStatusJobData = {
  context: ShopContext;
  orderID: string;
  orderNumber?: number;
  status: OrderStatus.Cancelled | OrderStatus.Refunded;
  refundID?: string;
  webhookId?: string;
};

export type OrderJobData = {
  context: ShopContext;
  orderID: string;
  orderNumber: number;
  customerID: string;
  spentAmount: string;
  gameToken: string;
  // False for orders made outside Shopify's checkout. Missing on jobs queued
  // before this field existed.
  hasCheckoutToken?: boolean;
  contactEmail?: string;
  billingName?: string;
  lineItems: IOrderLineItem[];
  refundedLineItems: IOrderRefundedLineItem[];
  subtotalPriceSet: {
    shop_money: { amount: string; currency_code: string };
    presentment_money: { amount: string; currency_code: string };
  };
  sourceName?: string;
  hasGiftCardPayment: boolean;
  // Shopify's ID for the delivery that queued this job, the one shown in its
  // webhook dashboard. Only used in logs.
  webhookId?: string;
};

export interface OrderEditJobData {
  shop: string;
  orderID: string;
  editID: string;
  appID?: string;
  addedLineItems: { id: string; delta: number }[];
  removedLineItems: { id: string; delta: number }[];
  webhookId?: string;
}
interface OrderLineItemMoney {
  amount: string;
  currencyCode: string;
}
interface OrderLineItemMoneySet {
  shopMoney: OrderLineItemMoney;
  presentmentMoney: OrderLineItemMoney;
}
export interface OrderLineItemNode {
  id: string;
  title: string;
  variantTitle: string | null;
  product: {
    id: string;
    collections: {
      edges: { node: { id: string } }[];
    };
  } | null;
  variant: { id: string } | null;
  quantity: number;
  currentQuantity: number;
  originalTotalSet: OrderLineItemMoneySet;
  discountedTotalSet: OrderLineItemMoneySet;
  discountAllocations?: {
    allocatedAmountSet: {
      shopMoney: { amount: string };
      presentmentMoney: { amount: string };
    };
  }[];
}

export interface GetOrderLineItemsResponse {
  data?: {
    order?: {
      id: string;
      totalOutstandingSet?: { shopMoney: { amount: string } };
      lineItems?: {
        edges: Array<{ node: OrderLineItemNode }>;
      };
    } | null;
  };
}

export interface PendingEditAddition {
  editID: string;
  lineItemID: string;
  productID: string;
  variantID: string | null;
  collectionIDs: string[];
  amountShop: number;
  amountPresentment: number;
  shopCurrencyCode: string;
  presentmentCurrencyCode: string;
  addedAt: string;
}

export interface OrderPaidJobData {
  shop: string;
  orderID: string;
  webhookId?: string;
}
export interface AnalyticsSyncJobData {
  shop: string;
  year: number;
  month: number;
}
