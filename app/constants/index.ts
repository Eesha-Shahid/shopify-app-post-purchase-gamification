import { IndexFiltersProps } from "@shopify/polaris";
import { AcceptedFileType, FileUploadType, GameType, PrizeType, StatusType, ToneValue, WinningProbabilityMode } from "./enums";
import { DateRange } from "app/components/common/DateRangePicker";

export const SORT_OPTIONS = {
  NAME_ASC: 'name asc',
  NAME_DESC: 'name desc'
} as const;

export const SORT_LABELS: IndexFiltersProps['sortOptions'] = [
  {
    label: 'Name',
    directionLabel: 'A-Z',
    value: SORT_OPTIONS.NAME_ASC as unknown as `${string} ${'asc' | 'desc'}`,
  },
  {
    label: 'Name',
    directionLabel: 'Z-A',
    value: SORT_OPTIONS.NAME_DESC as unknown as `${string} ${'asc' | 'desc'}`,
  },
];

export const TABLE_LABELS: Record<string, { label: string, tone: string }> = {
  ALL: { label: 'all', tone: ToneValue.Info },
  ACTIVE: { label: StatusType.Active, tone: ToneValue.Success },
  DRAFT: { label: StatusType.Draft, tone: ToneValue.Warning },
  SCHEDULED: { label: StatusType.Scheduled, tone: ToneValue.Magic },
  INACTIVE: { label: StatusType.Inactive, tone: ToneValue.Critical },
};

export const STATUS_LABELS: Record<number, StatusType> = {
  1: StatusType.Active,
  2: StatusType.Draft,
  3: StatusType.Scheduled,
  4: StatusType.Inactive
}

export const STATUS_VALUES: Record<StatusType, number> = {
  [StatusType.Active]: 1,
  [StatusType.Draft]: 2,
  [StatusType.Inactive]: 3,
  [StatusType.Scheduled]: 4
}

export const GAME_LABELS: Record<number, GameType> = {
  1: GameType.TreasureBox,
  2: GameType.BlindBox,
  3: GameType.BreakThe3DTreausreBox,
  4: GameType.ScratchTheCard
}

export const GAME_VALUES: Record<GameType, { value: number, description: string }> = {
  [GameType.TreasureBox]: {
    value: 1,
    description: 'A chance-based game where customers are presented with three treasure boxes after making a purchase. They select one to unlock and reveal a surprise reward hidden inside. Simple, fast, and satisfying, a great way to add excitement post-checkout and make every order feel special.'
  },
  [GameType.BlindBox]: {
    value: 2,
    description: 'Three visually identical blind boxes are displayed, each holding a different hidden prize. Customers tap to choose and open one, discovering what’s inside in real time. The element of surprise creates an engaging moment that adds fun to the shopping experience and keeps customers coming back.'
  },
  [GameType.BreakThe3DTreausreBox]: {
    value: 3,
    description: 'A 3D treasure box appears on screen after a purchase. To unlock it, customers must tap repeatedly, building anticipation with each press. Once the box finally breaks open, their reward is revealed. A satisfying interaction that encourages participation and makes rewards feel earned.'
  },
  [GameType.ScratchTheCard]: {
    value: 4,
    description: 'Modeled after the nostalgic scratch card experience, this game invites customers to ‘scratch’ a digital card to reveal a hidden prize beneath. It’s quick, visual, and engaging. Offering a playful post-purchase moment that turns every order into an opportunity to win.'
  }
}

export const PRIZE_LABELS: Record<number, PrizeType> = {
  1: PrizeType.Coupon,
  2: PrizeType.FreeProduct,
  3: PrizeType.CustomPrize,
  4: PrizeType.NoPrize
}

export const PRIZE_VALUES: Record<PrizeType, { value: number, description: string }> = {
  [PrizeType.Coupon]: {
    value: 1,
    description: 'Create a discount code from Shopify’s interface, and add the unique code here.'
  },
  [PrizeType.FreeProduct]: {
    value: 2,
    description: 'Select the product(s) from your store that you will like to give as a prize.'
  },
  [PrizeType.CustomPrize]: {
    value: 3,
    description: '*This is a custom prize that is currently not on your store.'
  },
  [PrizeType.NoPrize]: {
    value: 4,
    description: '*No prize will be given out.'
  },
};

export const WINNING_PROBABILITY_LABELS: Record<number, WinningProbabilityMode> = {
  1: WinningProbabilityMode.Percentage,
  2: WinningProbabilityMode.GameCreditCount,
}

export const WINNING_PROBABILITY_VALUES: Record<WinningProbabilityMode, { value: number, description: string }> = {
  [WinningProbabilityMode.Percentage]: {
    value: 1,
    description: '*Total percentage value for all prizes must add up to exactly 100%.'
  },
  [WinningProbabilityMode.GameCreditCount]: {
    value: 2,
    description: '*This prize is awarded to one player only. The person playing when the game reaches the number of plays you entered above.'
  },
}

export const EXTENSION_TO_MIME: Record<string, AcceptedFileType> = {
  jpg: AcceptedFileType.JPEG,
  jpeg: AcceptedFileType.JPEG,
  png: AcceptedFileType.PNG,
};

export const FILE_TYPE_MAP: Record<FileUploadType, { resource: string, content: string, mime: string }> = {
  [FileUploadType.Image]: {
    mime: 'image/*',
    resource: 'FILE',
    content: 'IMAGE'
  },
} as const;

const today = new Date(new Date().setHours(0, 0, 0, 0));
const yesterday = new Date(
  new Date(new Date().setDate(today.getDate() - 1)).setHours(0, 0, 0, 0),
);
export const DATE_RANGES: DateRange[] = [
  {
    title: "Today",
    alias: "today",
    period: {
      since: today,
      until: today,
    },
  },
  {
    title: "Yesterday",
    alias: "yesterday",
    period: {
      since: yesterday,
      until: yesterday,
    },
  },
  {
    title: "Last 7 days",
    alias: "last7days",
    period: {
      since: new Date(
        new Date(new Date().setDate(today.getDate() - 7)).setHours(
          0,
          0,
          0,
          0,
        ),
      ),
      until: yesterday,
    },
  },
  {
    title: "Last 90 days",
    alias: "last90days",
    period: {
      since: new Date(
        new Date(new Date().setDate(today.getDate() - 90)).setHours(
          0,
          0,
          0,
          0,
        ),
      ),
      until: yesterday,
    },
  },
];