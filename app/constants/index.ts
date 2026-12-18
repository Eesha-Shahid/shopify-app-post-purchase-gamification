import { LANGUAGES } from "i18n/languages";
import { ICouponAutoGenerateConfig } from "app/definitions/types";
import {
  AcceptedFileType,
  FileUploadType,
  GameType,
  PaymentStatusType,
  PrizeType,
  StatusType,
  ToneValue,
  SortType,
  WinningProbabilityMode,
} from "./enums";

export const TABLE_LABELS: Record<string, { label: string; tone: string }> = {
  ALL: { label: "all", tone: ToneValue.Info },
  ACTIVE: { label: StatusType.Active, tone: ToneValue.Success },
  DRAFT: { label: StatusType.Draft, tone: ToneValue.Info },
  SCHEDULED: { label: StatusType.Scheduled, tone: ToneValue.Caution },
  ENDED: { label: StatusType.Ended, tone: ToneValue.Info },
};

export const STATUS_LABELS: Record<number, StatusType> = {
  1: StatusType.Active,
  2: StatusType.Draft,
  3: StatusType.Scheduled,
  4: StatusType.Ended,
};

export const PAYMENT_STATUS_LABELS: Record<number, PaymentStatusType> = {
  0: PaymentStatusType.Paid,
  1: PaymentStatusType.Cancelled,
  2: PaymentStatusType.Refunded,
  3: PaymentStatusType.PartiallyRefunded
};

export const STATUS_VALUES: Record<StatusType, number> = {
  [StatusType.Active]: 1,
  [StatusType.Draft]: 2,
  [StatusType.Ended]: 3,
  [StatusType.Scheduled]: 4,
};

export const GAME_LABELS: Record<number, GameType> = {
  1: GameType.TreasureBox,
  2: GameType.BlindBox,
  3: GameType.ThreeDTreausreBox,
  4: GameType.ScratchTheCard,
  5: GameType.Gachapon
};

export const GAME_VALUES: Record<
  GameType,
  { value: number; description: string }
> = {
  [GameType.TreasureBox]: {
    value: 1,
    description:
      "A chance-based game where customers are presented with three treasure boxes after making a purchase. They select one to unlock and reveal a surprise reward hidden inside. Simple, fast, and satisfying, a great way to add excitement post-checkout and make every order feel special.",
  },
  [GameType.BlindBox]: {
    value: 2,
    description:
      "Three visually identical blind boxes are displayed, each holding a different hidden prize. Customers tap to choose and open one, discovering what’s inside in real time. The element of surprise creates an engaging moment that adds fun to the shopping experience and keeps customers coming back.",
  },
  [GameType.ThreeDTreausreBox]: {
    value: 3,
    description:
      "A 3D treasure box appears on screen after a purchase. Customers must tap to unlock and reveal their reward. A satisfying interaction that builds anticipation, encourages participation and makes rewards feel earned.",
  },
  [GameType.ScratchTheCard]: {
    value: 4,
    description:
      "Modeled after the nostalgic scratch card experience, this game invites customers to ‘scratch’ a digital card to reveal a hidden prize beneath. It’s quick, visual, and engaging. Offering a playful post-purchase moment that turns every order into an opportunity to win.",
  },
  [GameType.Gachapon]: {
    value: 5,
    description:
      "Inspired by classic capsule toy machines, this game lets customers spin a virtual gachapon machine to receive a random prize. Each interaction builds anticipation as the capsule opens to reveal the reward inside, creating a fun, collectible-style experience that encourages repeat engagement.",
  },
};

export const PRIZE_LABELS: Record<number, PrizeType> = {
  1: PrizeType.Coupon,
  2: PrizeType.FreeProduct,
  3: PrizeType.CustomPrize,
  4: PrizeType.NoPrize,
};

export const PRIZE_VALUES: Record<
  PrizeType,
  { value: number; description: string; congratulatory_message: string }
> = {
  [PrizeType.Coupon]: {
    value: 1,
    description:
      "Create a discount code from Shopify’s interface, and add the unique code here.",
    congratulatory_message: "Congratulations! You’ve won a free coupon code: (coupon code). Save it and use it on your next order to enjoy a surprise reward at checkout!"
  },
  [PrizeType.FreeProduct]: {
    value: 2,
    description:
      "Select the product(s) from your store that you will like to give as a prize.",
    congratulatory_message: "Congratulations! You have won a free product. We will add this to your delivery order and will be on the way to you."
  },
  [PrizeType.CustomPrize]: {
    value: 3,
    description: "*This is a custom prize that you can define, even if it is not currently listed in your store (e.g. a brand new iPhone 17). Simply enter the prize name accordingly.",
    congratulatory_message: "Congratulations! You have won the Special Prize: (special prize). We will contact you soon for the prize collection."
  },
  [PrizeType.NoPrize]: {
    value: 4,
    description: "*No prize will be given out. Simply enter the prize name accordingly (e.g. “Better Luck Next Time”).",
    congratulatory_message: "Thank you for participating in our Shop & Win campaign. While you didn’t win this time, we hope you’ll join us again soon for more chances to win."
  },
};

export const WINNING_PROBABILITY_LABELS: Record<
  number,
  WinningProbabilityMode
> = {
  1: WinningProbabilityMode.Percentage,
  2: WinningProbabilityMode.GameCreditCount,
};

export const WINNING_PROBABILITY_VALUES: Record<
  WinningProbabilityMode,
  { value: number; description: string }
> = {
  [WinningProbabilityMode.Percentage]: {
    value: 1,
    description:
      "*Total percentage value for all prizes must add up to exactly 100%.",
  },
  [WinningProbabilityMode.GameCreditCount]: {
    value: 2,
    description:
      "*This prize is awarded to one player only. The person playing when the game reaches the number of plays you entered above.",
  },
};

export const EXTENSION_TO_MIME: Record<string, AcceptedFileType> = {
  jpg: AcceptedFileType.JPEG,
  jpeg: AcceptedFileType.JPEG,
  png: AcceptedFileType.PNG,
  webp: AcceptedFileType.WEBP,
};

export const MIME_TO_EXTENSIONS: Record<AcceptedFileType, string[]> = {
  [AcceptedFileType.JPEG]: ["jpg", "jpeg"],
  [AcceptedFileType.PNG]: ["png"],
  [AcceptedFileType.WEBP]: ["webp"],
};

export const FILE_TYPE_MAP: Record<
  FileUploadType,
  { resource: string; content: string; mime: string }
> = {
  [FileUploadType.Image]: {
    mime: "image/*",
    resource: "FILE",
    content: "IMAGE",
  },
} as const;

export const SEGMENT_OPTIONS = [
  { label: "Dashboard", value: "dashboard", path: "/app/dashboard" },
  {
    label: "Post-Purchase Gamification Campaign",
    value: "gamification-campaigns",
    path: "/app/gamification-campaigns",
  },
  { label: "Orders & Prizes Won", value: "orders", path: "/app/orders" },
  { label: "Settings", value: "settings", path: "/app/settings" },
  { label: "Support", value: "support", path: "/app/support" },
  { label: "Integrations", value: "integrations", path: "/app/integrations"}
];


const round = (v: number) => v ? Number(v.toFixed(2)) : '0';

export const METRIC_CONFIG = [
  {
    key: "additionalRevenue",
    title: "Revenue Generated From Gamification Post Purchase",
    format: (v: number) => `SGD $${round(v)}`,
  },
  {
    key: "totalGamePlays",
    title: "Total Game Plays",
    format: (v: number) => `${v}`,
  },
  {
    key: "averageOrderValue",
    title: "Average Order Value",
    format: (v: number) => `SGD $${round(v)}`,
  },
  {
    key: "averageCustomerLifetimeValue",
    title: "Average Customer Lifetime Value",
    format: (v: number) => `SGD $${round(v)}`,
  },
] as const;

export const SORT_MAP: Record<"date" | "string" | "numeric" | "default", { value: SortType; label: string }[]> = {
  date: [
    { value: SortType.Ascending, label: "Oldest to newest" },
    { value: SortType.Descending, label: "Newest to oldest" },
  ],
  string: [
    { value: SortType.Ascending, label: "A-Z" },
    { value: SortType.Descending, label: "Z-A" },
  ],
  numeric: [
    { value: SortType.Ascending, label: "Low to High" },
    { value: SortType.Descending, label: "High to Low" },
  ],
  default: [
    { value: SortType.Ascending, label: "Ascending" },
    { value: SortType.Descending, label: "Descending" },
  ],
};

export const SUPPORTED_PREVIEW_GAME_TYPES: Record<
  number,
  { boxSelector: string; containerSelector: string }
> = {
  1: { boxSelector: '[data-testid="treasure-box"]', containerSelector: "#treasure-box-game-root" },
  2: { boxSelector: '[data-testid="blind-box"]', containerSelector: "#blind-box-game-root" },
};

// Languages customers can see the game, checkout block, storefront widgets and emails in:
// every language pulled from Tolgee into i18n/locales (`npm run i18n:pull`).
export const DEFAULT_CUSTOMER_LANGUAGE = "en";

const languageLabel = (code: string) => {
  try {
    const english = new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
    const native = new Intl.DisplayNames([code], { type: "language" }).of(code) ?? code;
    return native.toLowerCase() === english.toLowerCase()
      ? english
      : `${native.charAt(0).toUpperCase()}${native.slice(1)} (${english})`;
  } catch {
    return code;
  }
};

export const CUSTOMER_LANGUAGES: { value: string; label: string }[] = LANGUAGES.map(
  (code) => ({ value: code, label: languageLabel(code) }),
);


export const createDefaultCouponAutoGenerateConfig = (): ICouponAutoGenerateConfig => ({
  settingsType: "AMOUNT_OFF_PRODUCTS",
  discountValueType: "PERCENTAGE",
  discountValue: null,
  appliesToType: "PRODUCTS",
  appliesToResources: [],
  countriesType: "ALL",
  countries: [],
  maximumShippingPrice: null,
  appliesOncePerOrder: false,
  usageLimit: null,
  minimumRequirement: { type: "NONE" },
  purchaseType: "ONE_TIME",
  recurringCycleLimit: null,
  recurringPayments: "FIRST_PAYMENT_ONLY",
  setEndDate: false,
  startsAt: null,
  endsAt: null,
});