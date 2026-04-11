import { ShopContext } from "app/definitions/types";

export type EmailData = {
  to: string;
  subject: string;
  html: string;
  replyTo?: string | string[];
}

export type Recipient = {
  name: string;
  email: string;
}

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
      context: ShopContext;
      orderID: number;
      prize: DiscountCodePrize;
    }
  | {
      type: "custom_prize";
      context: ShopContext;
      orderID: number;
      prize: CustomPrize;
    }
  | {
      type: "gamification-link";
      recipient: Recipient;
      link: string;
    }
  | {
      type: "support-request";
      shop: string;
      sender: Recipient;
      phone: string;
      message: string;
    }

export type NoteJobData = {
  context: ShopContext;
  orderID: number;
};

export type CartJobData = {
  context: ShopContext;
  orderID: number;
  products: number[];
};