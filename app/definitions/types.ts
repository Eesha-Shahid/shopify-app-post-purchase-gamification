export interface IProduct {
  id: number;
  title: string;
  url: string | null;
}

export interface IProductVariant {
  id: string;
  displayName: string;
  media: {
    nodes: {
      preview: {
        image: {
          url: string;
        };
      };
    }[];
  };
}

export interface ILineItem {
  id: string;
  name: string;
  quantity: number;
  discountedUnitPriceSet: {
    shopMoney: {
      amount: number;
    };
  };
  variant: {
    id: string;
  };
}

export type ShopContext = {
  shop: string;
  accessToken: string;
};

export type ShopifyMutationError = {
  field: string;
  message: string;
};
export interface CustomFile {
  id: string | null;
  url: File | string | null;
}

export interface IWinningProbability {
  mode: number;
  value: number | null;
}

export interface IBasePrize {
  id: number;
  name: string;
  message?: string;
  winningProbability: IWinningProbability;
  winnerLimit?: number | null;
  winnerCount?: number;
  imageFile: CustomFile | null;
  deletedAt?: Date | string | null;
}

export type CouponMode = "MANUAL" | "AUTO_GENERATE";

export interface ICountry {
  code: string;
  name: string;
}

export type IMinimumRequirement =
  | { type: "NONE" }
  | { type: "SUBTOTAL"; greaterThanOrEqualToSubtotal: number }
  | { type: "QUANTITY"; greaterThanOrEqualToQuantity: number };

export interface ICouponAutoGenerateConfig {
  settingsType: "AMOUNT_OFF_PRODUCTS" | "FREE_SHIPPING";

  // Amount Off Products — maps to DiscountCodeBasicInput.customerGets
  discountValueType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: number | null;
  appliesToType: "PRODUCTS" | "COLLECTIONS";
  appliesToResources: IScopedResource[];

  // Free Shipping — maps to DiscountCodeFreeShippingInput.destination / maximumShippingPrice
  countriesType: "ALL" | "SELECTED";
  countries: ICountry[];
  maximumShippingPrice: number | null;

  appliesOncePerOrder: boolean;
  usageLimit: number | null;
  minimumRequirement: IMinimumRequirement;
  purchaseType: "ONE_TIME" | "SUBSCRIPTION" | "BOTH";
  recurringCycleLimit: number | null;
  recurringPayments: "FIRST_PAYMENT_ONLY" | "SET_NUMBER" | "ALL_PAYMENTS";
  setEndDate: boolean;
  startsAt: string | null;
  endsAt: string | null;
}

export interface ICouponPrize extends IBasePrize {
  type: number;
  discountCode: string | null;
  couponMode?: CouponMode;
  couponAutoGenerate?: ICouponAutoGenerateConfig | null;
}

export interface IFreeProductPrize extends IBasePrize {
  type: number;
  products: number[] | null;
}

export interface ICustomPrize extends IBasePrize {
  type: number;
}

export interface INoPrize extends IBasePrize {
  type: number;
}

export type IPrize = ICouponPrize | IFreeProductPrize | ICustomPrize | INoPrize;

export interface IGameVisuals {
  gameVisualsEnabled: boolean;

  backgroundImage: CustomFile | null;
  backgroundImageMobile: CustomFile | null;
  giftBoxClosedImage: CustomFile | null;
  giftBoxOpenImage: CustomFile | null;

  textFont: string | null;
  buttonTextFont: string | null;

  congratsMessageColorEnabled: boolean;
  congratsMessageColor: string | null;

  playAgainTextColorEnabled: boolean;
  playAgainTextColor: string | null;

  playAgainButtonColorEnabled: boolean;
  playAgainButtonColor: string | null;

  playAgainButtonBorderColorEnabled: boolean;
  playAgainButtonBorderColor: string | null;
}

export interface IScopedResource {
  type: "COLLECTION" | "PRODUCT";
  id: string;
  title: string;
  image?: string | null;
  variantIds?: string[];
  variantTitles?: string[];
}

export interface IGamificationCampaign extends IGameVisuals {
  id: number;
  name: string;
  status: number;
  start: string | null;
  end: string | null;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  gameType: number;
  playCount: number;
  creditPerAmount: number | null;
  maxCredit?: number | null;
  scopeType: "ALL" | "SPECIFIC";
  scopedResources?: IScopedResource[] | null;
  prizes: IPrize[];
  ordersAndPrizes: IOrderAndPrize[];
  excludePosOrders: boolean;
  deletedAt?: string | null;
}

export interface IAddress {
  name: string;
}

export interface IOrderLineItem {
  lineItemID: string;
  productID: string;
  variantID: string | null;
  amount: number;
  collectionIDs: string[];
}

export interface IOrderRefundedLineItem {
  lineItemID: string;
  refundedAmount: number;
}

export interface IOrderRefund {
  id: string;
  amount: number; // this specific refund's totalRefundedSet amount
  merchandiseAmount: number; // sum of this refund's refundLineItems subtotals only — excludes shipping/tax;
  refundLineItems: IOrderRefundedLineItem[]; // THIS refund's own itemized breakdown — not the order-wide cumulative list
  orderAdjustmentAmount: number; // sum of this refund's orderAdjustments (a merchant-typed "Refund amount" not tied to any line item) — already excludes shipping (tracked separately via refundShippingLines) and tax (tracked separately via taxAmountSet)
  wentToGiftCard: boolean; // true if any of this refund's money went back to the gift card
}
export interface IOrder {
  id: number;
  orderNumber: number;
  remainingCredit: number;
  customerID: number;
  gameToken: string;
  hmac: string;
  gameLink: string;
  spentAmount: number;
  refundAmount: number;
  refundedProductAmount: number;
  subtotalAmount: number;
  netAmount: number;
  customerName: string;
  customerEmail: string | null;
  // customerPhone: string | null;
  currencyCode: string;
  lineItems: IOrderLineItem[];
  refundedLineItems: IOrderRefundedLineItem[];
  refunds: IOrderRefund[]; // per-refund breakdown, not cumulative
  sourceName?: string;
  hasGiftCardPayment: boolean;
}

export interface IOrderAndPrize {
  id: number;
  remainingCredit: number;
  order: IOrder;
  prizes: string[];
  campaign: IGamificationCampaign;
  status: number;
  createdAt: Date | string;
  totalAmountCharged: number;
}

export interface ICampaignSnapshot {
  maxCredit?: number | null;
}

export interface IShopifyPriceSet {
  shopMoney: {
    amount: string | null;
  };
}

export interface IShopifyOrder {
  id: string;
  name: string;
  number: number;
  createdAt: string;
  customer: {
    id: string;
    displayName: string;
    defaultEmailAddress: {
      emailAddress: string;
    };
    // defaultPhoneNumber: {
    //   phoneNumber: string;
    // }
  };
  totalPriceSet: IShopifyPriceSet;
  subtotalPriceSet: IShopifyPriceSet;
  totalRefundedSet: IShopifyPriceSet;
  originalTotalPriceSet: IShopifyPriceSet;
  currentTotalPriceSet: IShopifyPriceSet;
  netPaymentSet: IShopifyPriceSet;
  lineItems: {
    nodes: {
      quantity: number;
      originalUnitPriceSet: IShopifyPriceSet;
      discountAllocations: {
        allocatedAmountSet: IShopifyPriceSet;
      }[];
    }[];
  };
  refunds: [
    {
      edges: [
        {
          node: {
            lineItem: { id: string };
            subtotalSet: IShopifyPriceSet;
          };
        },
      ];
    },
  ];
}

export interface IShopifyRefund {
  id: string;
  totalRefundedSet: IShopifyPriceSet;
  transactions: {
    edges: { node: { gateway: string; status: string } }[];
  };
  refundShippingLines: {
    edges: {
      node: {
        subtotalAmountSet: IShopifyPriceSet;
      };
    }[];
  };
  refundLineItems: {
    edges: {
      node: {
        lineItem: { id: string };
        subtotalSet: IShopifyPriceSet;
      };
    }[];
  };
  orderAdjustments: {
    edges: {
      node: {
        amountSet: IShopifyPriceSet;
      };
    }[];
  };
}

export interface IShopifyCustomer {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  numberOfOrders: number;
  amountSpent: {
    amount: number;
    currencyCode: string;
  };
}

export interface SupportFormType {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  message: string;
}

export interface PrizeSnapshot {
  name: string;
  message?: string;
  type: number;
  imageFileID?: string;
  discountCode?: string;
}

export interface IUsageRecord {
  shop: string;
  orderID: number;
  amount: number;
  description: string;
  status: number;
}
