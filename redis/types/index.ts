import { IOrderLineItem, IOrderRefundedLineItem, ShopContext } from "app/definitions/types";
import { OrderStatus } from "redis/constants/enum";

export type EmailData = {
  to: string;
  subject: string;
  html: string;
  replyTo?: string | string[];
  from?: string;
}

export type ContactInfo = {
  name: string;
  email: string;
}

export interface Recipient extends ContactInfo {}
export interface Sender extends Pick<ContactInfo, 'name'> {}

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
    }
  | {
      type: "app-welcome";
      recipient: Recipient;
      shop: string;
    }
  | {
      type: "app-goodbye";
      recipient: Recipient;
      shop: string;
    }

export type JobData = {
  context: ShopContext;
  orderID: number;
}

export interface NoteJobData extends JobData {}
export interface CartJobData extends JobData {
  products: number[];
}

export type OrderStatusJobData = {
  context: ShopContext;
  orderID: string;
  orderNumber?: number;
  status: OrderStatus.Cancelled | OrderStatus.Refunded;
  refundLineItems?: unknown;
};

export type OrderJobData = {
  context: ShopContext;
  orderID: string;
  orderNumber: number;
  customerID: string;
  spentAmount: string;
  gameToken: string;
  contactEmail?: string;
  billingName?: string;
  lineItems: IOrderLineItem[];
  refundedLineItems: IOrderRefundedLineItem[];
  subtotalPriceSet: {
    shop_money: { amount: string; currency_code: string };
    presentment_money: { amount: string; currency_code: string };
  };
};
