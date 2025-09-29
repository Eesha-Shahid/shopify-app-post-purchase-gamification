import { IGamificationCampaign, IPrize } from "app/definitions/types";
import { ErrorPayload } from "app/utils";
import { GamificationCampaignSchema } from "app/definitions/validators";
import z, { ZodSafeParseResult } from "zod";
import { BannerState } from "../common/types";
import { ComplexAction } from "@shopify/polaris";

/* ---------- Base Types ---------- */
type ValidationResult = ZodSafeParseResult<z.infer<typeof GamificationCampaignSchema>>;

type ActionProps = {
  content: string;
  accessibilityLabel: string;
  onAction: () => void;
  loading: boolean;
};

type FieldError = {
  field: string;
  error: string;
};

/* ---------- Form State ---------- */
interface GamificationCampaignFormState
  extends Omit<IGamificationCampaign, "id" | "start" | "end" | "ordersAndPrizes"> {
  setEndDate: boolean;
}

interface GamificationCampaignState {
  validation: ZodSafeParseResult<
    z.infer<typeof GamificationCampaignSchema>
  > | null,
  modalVisibility: boolean
  bannerState: BannerState
}

/* ---------- Props ---------- */
interface GamificationCampaignFormProps {
  data: GamificationCampaignFormState;
  setData: React.Dispatch<React.SetStateAction<GamificationCampaignFormState>>;
  isSubmitting: boolean;
  bannerState: BannerState;
  setBannerState: (paylod: BannerState) => void;
  actions: {
    primary: ActionProps;
    secondary?: ComplexAction[];
  }
  validation: ValidationResult | null;
}

interface PrizeListProps {
  gameType: number;
  playCount: number;
  prizes: IPrize[];
  setPrizes: React.Dispatch<React.SetStateAction<IPrize[]>>;
  isSubmitting: boolean;
  error?: Omit<ErrorPayload, "field" | "index"> & {
    field: string;
    index: number;
  };
}

interface ScheduleProps {
  value: string;
  onChange: (value: string) => void;
}

interface DateTimeProps {
  date: ScheduleProps;
  time: ScheduleProps;
}

interface DateSchedulerProps {
  start: DateTimeProps;
  end: DateTimeProps;
  setEndDate: boolean;
  onSetEndDate: (value: boolean) => void;
  error?: FieldError;
}

interface GamePreviewProps {
  selectedGame?: number;
  prizes: IPrize[];
  playCount: number;
}

/* ---------- Exports ---------- */
export type {
  // Props
  BannerState,
  GamificationCampaignFormProps,
  PrizeListProps,
  DateSchedulerProps,

  // States
  GamificationCampaignFormState,
  GamificationCampaignState,
  GamePreviewProps
};
