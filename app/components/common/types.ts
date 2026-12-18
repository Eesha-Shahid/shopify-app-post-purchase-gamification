import { CallbackEvent } from "@shopify/polaris-types";
import { AcceptedFileType, StatusType, ToneValue } from "app/constants/enums";
import { CSSProperties, ReactNode } from "react";

// /* ---------- Base Types ---------- */
export type ItemProps = {
  id: number | string;
  title: string;
  url: string | null;
  color?: string;
  status?: StatusType | string;
  disabled?: boolean;
};

type BannerState = {
  content: string | null;
  visible: boolean;
};

type PageAction = {
  content: string;
  accessibilityLabel: string;
  onClick?: () => void;
  href?: string;
  tone?: "auto" | "neutral" | "critical";
  loading?: boolean;
  commandFor?: string;
  command?: "--auto" | "--show" | "--hide" | "--toggle" | "--copy";
  disabled?: boolean;
}

// /* ---------- Form State ---------- */
interface ConnectedItemsState<T extends ItemProps> {
  emptyPlaceholder: {
    items: React.ReactNode | undefined;
    connectedItems: React.ReactNode | undefined;
  };
  query: {
    items: string;
    connectedItems: string;
    placeholder: string;
  };
  items: {
    selected: T[];
    filteredConnected: T[];
    filtered: T[];
  };
}

// /* ---------- Props ---------- */
interface AccordionProps {
  items: ({
    title: string;
    content: React.ReactNode;
  }  & { globalIndex?: number })[];
  openIndex: number | null;
  onToggle: (globalIndex: number) => void;
}

interface ConnectedItemsProps<T extends ItemProps> {
  id?: string;
  error?: string;
  showEmptyPlaceholder?: boolean;
  resourceName: {
    singular: string;
    plural: string;
  };
  connectedItems: T[];
  items: T[];
  action: {
    onRemove: (id: number) => void;
    onSave: (items: T[]) => void;
  };
}

interface CustomDropZoneProps {
  label: string;
  value?: File | string;
  acceptedTypes: AcceptedFileType[];
  onChange?: (files: File[] | File | null) => void;
  error?: string;
}

interface CustomInlineErrorProps {
  error?: string | null;
}

type SizeUnits = `${number}px` | `${number}%` | `0`;
type SizeUnitsOrNone = SizeUnits | "none";
type IconType =
  | "adjust"
  | "affiliate"
  | "airplane"
  | "alert-bubble"
  | "alert-circle"
  | "alert-diamond"
  | "alert-location"
  | "alert-octagon"
  | "alert-octagon-filled"
  | "alert-triangle"
  | "app-extension"
  | "apps"
  | "archive"
  | "arrow-down"
  | "arrow-down-circle"
  | "arrow-left"
  | "arrow-left-circle"
  | "arrow-right"
  | "arrow-right-circle"
  | "arrow-up"
  | "arrow-up-circle"
  | "arrow-up-right"
  | "arrows-in-horizontal"
  | "arrows-out-horizontal"
  | "attachment"
  | "automation"
  | "backspace"
  | "bag"
  | "bank"
  | "barcode"
  | "bill"
  | "blank"
  | "blog"
  | "bolt"
  | "bolt-filled"
  | "book"
  | "book-open"
  | "bug"
  | "bullet"
  | "business-entity"
  | "button"
  | "button-press"
  | "calculator"
  | "calendar"
  | "calendar-check"
  | "calendar-compare"
  | "calendar-list"
  | "calendar-time"
  | "camera"
  | "camera-flip"
  | "caret-down"
  | "caret-left"
  | "caret-right"
  | "caret-up"
  | "cart"
  | "cart-abandoned"
  | "cart-discount"
  | "cart-down"
  | "cart-sale"
  | "cart-up"
  | "cash-dollar"
  | "cash-euro"
  | "cash-pound"
  | "cash-rupee"
  | "cash-yen"
  | "catalog-product"
  | "categories"
  | "channels"
  | "chart-cohort"
  | "chart-donut"
  | "chart-funnel"
  | "chart-histogram-first"
  | "chart-histogram-first-last"
  | "chart-histogram-flat"
  | "chart-histogram-full"
  | "chart-histogram-growth"
  | "chart-histogram-last"
  | "chart-histogram-second-last"
  | "chart-horizontal"
  | "chart-line"
  | "chart-popular"
  | "chart-stacked"
  | "chart-vertical"
  | "chat"
  | "chat-new"
  | "chat-referral"
  | "check"
  | "check-circle"
  | "check-circle-filled"
  | "checkbox"
  | "chevron-down"
  | "chevron-down-circle"
  | "chevron-left"
  | "chevron-left-circle"
  | "chevron-right"
  | "chevron-right-circle"
  | "chevron-up"
  | "chevron-up-circle"
  | "circle"
  | "circle-dashed"
  | "clipboard"
  | "clipboard-check"
  | "clipboard-checklist"
  | "clock"
  | "clock-revert"
  | "code"
  | "code-add"
  | "collection"
  | "collection-featured"
  | "collection-list"
  | "collection-reference"
  | "color"
  | "color-none"
  | "compass"
  | "compose"
  | "confetti"
  | "connect"
  | "content"
  | "contract"
  | "corner-pill"
  | "corner-round"
  | "corner-square"
  | "credit-card"
  | "credit-card-cancel"
  | "credit-card-percent"
  | "credit-card-reader"
  | "credit-card-reader-chip"
  | "credit-card-reader-tap"
  | "credit-card-secure"
  | "credit-card-tap-chip"
  | "crop"
  | "currency-convert"
  | "cursor"
  | "cursor-banner"
  | "cursor-option"
  | "data-presentation"
  | "data-table"
  | "database"
  | "database-add"
  | "database-connect"
  | "delete"
  | "delivery"
  | "desktop"
  | "disabled"
  | "discount"
  | "discount-add"
  | "discount-code"
  | "dns-settings"
  | "dock-floating"
  | "dock-side"
  | "domain"
  | "domain-landing-page"
  | "domain-new"
  | "domain-redirect"
  | "download"
  | "drag-drop"
  | "drag-handle"
  | "duplicate"
  | "edit"
  | "email"
  | "email-follow-up"
  | "email-newsletter"
  | "enabled"
  | "enter"
  | "envelope"
  | "envelope-soft-pack"
  | "eraser"
  | "exchange"
  | "exit"
  | "export"
  | "external"
  | "eye-check-mark"
  | "eye-dropper"
  | "eye-dropper-list"
  | "eye-first"
  | "eyeglasses"
  | "favicon"
  | "file"
  | "file-list"
  | "filter"
  | "filter-active"
  | "flag"
  | "flip-horizontal"
  | "flip-vertical"
  | "flower"
  | "folder"
  | "folder-add"
  | "folder-down"
  | "folder-remove"
  | "folder-up"
  | "food"
  | "foreground"
  | "forklift"
  | "forms"
  | "games"
  | "gauge"
  | "gift-card"
  | "git-branch"
  | "git-commit"
  | "git-repository"
  | "globe"
  | "globe-asia"
  | "globe-europe"
  | "globe-lines"
  | "globe-list"
  | "grid"
  | "hashtag"
  | "hashtag-decimal"
  | "hashtag-list"
  | "heart"
  | "hide"
  | "hide-filled"
  | "home"
  | "icons"
  | "identity-card"
  | "image"
  | "image-add"
  | "image-alt"
  | "image-explore"
  | "image-magic"
  | "image-none"
  | "image-with-text-overlay"
  | "images"
  | "import"
  | "in-progress"
  | "incentive"
  | "incoming"
  | "incomplete"
  | "info"
  | "inheritance"
  | "inventory"
  | "inventory-updated"
  | "iq"
  | "key"
  | "keyboard"
  | "keyboard-filled"
  | "keyboard-hide"
  | "label-printer"
  | "language"
  | "language-translate"
  | "layout-block"
  | "layout-buy-button"
  | "layout-buy-button-horizontal"
  | "layout-buy-button-vertical"
  | "layout-column-1"
  | "layout-columns-2"
  | "layout-columns-3"
  | "layout-footer"
  | "layout-header"
  | "layout-logo-block"
  | "layout-popup"
  | "layout-rows-2"
  | "layout-section"
  | "layout-sidebar-left"
  | "layout-sidebar-right"
  | "lightbulb"
  | "link"
  | "link-list"
  | "list-bulleted"
  | "list-numbered"
  | "live"
  | "location"
  | "location-none"
  | "lock"
  | "map"
  | "markets"
  | "markets-euro"
  | "markets-rupee"
  | "markets-yen"
  | "maximize"
  | "measurement-size"
  | "measurement-size-list"
  | "measurement-volume"
  | "measurement-volume-list"
  | "measurement-weight"
  | "measurement-weight-list"
  | "media-receiver"
  | "megaphone"
  | "mention"
  | "menu"
  | "menu-horizontal"
  | "menu-vertical"
  | "merge"
  | "metafields"
  | "metaobject"
  | "metaobject-list"
  | "metaobject-reference"
  | "microphone"
  | "minimize"
  | "minus"
  | "minus-circle"
  | "mobile"
  | "money"
  | "money-none"
  | "moon"
  | "nature"
  | "note"
  | "note-add"
  | "notification"
  | "order"
  | "order-batches"
  | "order-draft"
  | "order-first"
  | "order-fulfilled"
  | "order-repeat"
  | "order-unfulfilled"
  | "orders-status"
  | "organization"
  | "outdent"
  | "outgoing"
  | "package"
  | "package-fulfilled"
  | "package-on-hold"
  | "package-returned"
  | "page"
  | "page-add"
  | "page-attachment"
  | "page-clock"
  | "page-down"
  | "page-heart"
  | "page-list"
  | "page-reference"
  | "page-remove"
  | "page-report"
  | "page-up"
  | "pagination-end"
  | "pagination-start"
  | "paint-brush-flat"
  | "paint-brush-round"
  | "paper-check"
  | "passkey"
  | "paste"
  | "pause-circle"
  | "payment"
  | "payment-capture"
  | "payout"
  | "payout-dollar"
  | "payout-euro"
  | "payout-pound"
  | "payout-rupee"
  | "payout-yen"
  | "person"
  | "person-add"
  | "person-exit"
  | "person-list"
  | "person-lock"
  | "person-remove"
  | "person-segment"
  | "personalized-text"
  | "phone"
  | "phone-in"
  | "phone-out"
  | "pin"
  | "pin-remove"
  | "plan"
  | "play"
  | "play-circle"
  | "plus"
  | "plus-circle"
  | "plus-circle-down"
  | "plus-circle-filled"
  | "plus-circle-up"
  | "point-of-sale"
  | "price-list"
  | "print"
  | "product"
  | "product-add"
  | "product-cost"
  | "product-list"
  | "product-reference"
  | "product-remove"
  | "product-return"
  | "product-unavailable"
  | "profile"
  | "profile-filled"
  | "question-circle"
  | "question-circle-filled"
  | "receipt"
  | "receipt-dollar"
  | "receipt-euro"
  | "receipt-paid"
  | "receipt-pound"
  | "receipt-refund"
  | "receipt-rupee"
  | "receipt-yen"
  | "receivables"
  | "redo"
  | "referral-code"
  | "refresh"
  | "remove-background"
  | "replace"
  | "replay"
  | "reset"
  | "return"
  | "reward"
  | "rocket"
  | "rotate-left"
  | "rotate-right"
  | "sandbox"
  | "save"
  | "search"
  | "search-add"
  | "search-list"
  | "search-recent"
  | "search-resource"
  | "select"
  | "send"
  | "settings"
  | "share"
  | "shield-check-mark"
  | "shield-none"
  | "shield-pending"
  | "shield-person"
  | "shipping-label"
  | "shopcodes"
  | "slideshow"
  | "smiley-happy"
  | "smiley-joy"
  | "smiley-neutral"
  | "smiley-sad"
  | "social-ad"
  | "social-post"
  | "sort"
  | "sort-ascending"
  | "sort-descending"
  | "sound"
  | "sports"
  | "star"
  | "star-filled"
  | "star-list"
  | "status"
  | "status-active"
  | "stop-circle"
  | "store"
  | "store-import"
  | "store-managed"
  | "store-online"
  | "sun"
  | "table"
  | "table-masonry"
  | "tablet"
  | "target"
  | "tax"
  | "team"
  | "text"
  | "text-align-center"
  | "text-align-left"
  | "text-align-right"
  | "text-block"
  | "text-bold"
  | "text-color"
  | "text-font"
  | "text-font-list"
  | "text-grammar"
  | "text-in-columns"
  | "text-in-rows"
  | "text-indent"
  | "text-italic"
  | "text-quote"
  | "text-title"
  | "text-underline"
  | "text-with-image"
  | "theme"
  | "theme-edit"
  | "theme-store"
  | "theme-template"
  | "three-d-environment"
  | "thumbs-down"
  | "thumbs-up"
  | "tip-jar"
  | "toggle-off"
  | "toggle-on"
  | "transaction"
  | "transaction-fee-dollar"
  | "transaction-fee-euro"
  | "transaction-fee-pound"
  | "transaction-fee-rupee"
  | "transaction-fee-yen"
  | "transfer"
  | "transfer-in"
  | "transfer-internal"
  | "transfer-out"
  | "undo"
  | "unknown-device"
  | "unlock"
  | "upload"
  | "variant"
  | "view"
  | "viewport-narrow"
  | "viewport-short"
  | "viewport-tall"
  | "viewport-wide"
  | "wallet"
  | "wand"
  | "watch"
  | "wifi"
  | "work"
  | "work-list"
  | "wrench"
  | "x"
  | "x-circle";

interface CustomSelectProps {
  id?: string;
  label?: string;
  icon?: IconType;
  options: {
    value: string;
    label: string;
  }[];
  currentValue: string;
  onChange: (value: string) => void;
  error?: string;
  detail?: string;
  width?: SizeUnitsOrNone | undefined;
  required?: boolean;
}

interface CustomTabsProps {
  label?: string;
  options: { label: string; value: string }[];
  currentValue: string;
  onChange: (value: string) => void;
}

interface CustomTextfieldProps {
  id?: string;
  label?: string;
  type?: "text" | "number" | "textarea" | "email" | "tel";
  detail?: string;
  currentValue: string;
  onChange?: (value: string) => void;
  onInput?: (value: string) => void;
  onFocus?: ((event: CallbackEvent<"s-text-field">) => void) | null | undefined
  error?: string;
  placeholder?: string;
  size?: 'base' | 'small';
  icon?: string;
  required?: boolean;
  /** Style override merged onto the field's own label Typography — e.g.
   * to shrink a label a touch for a field nested under a parent section.
   * Leave unset to keep the default label size everywhere else. */
  labelStyle?: CSSProperties;

  // number-only props
  prefix?: string;
  suffix?: string;
  min?: number;
  max?: number;
  maxLength?: number;
  inputMode?: "decimal" | "numeric";
  includeNeg?: boolean;
}

interface CustomTimepickerProps {
  label?: string;
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  id?: string;
}

interface ErrorBannerProps {
  content: string;
  visible: boolean;
  onDismiss: (payload: BannerState) => void;
}

interface PageLayoutProps {
  title?: string;
  primaryAction?: PageAction;
  secondaryAction?: PageAction | PageAction[]; 
  actionsRender?: React.ReactNode;
  children: React.ReactNode;
  showFooterPrimaryAction?: boolean;
}

interface PopoverDateFieldProps {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

interface TypographyProps {
  text: string | ReactNode;
  type: 'heading' | 'paragraph'
  size: "xs" | "sm" | "base" | "lg" | 'xl' | '2xl';
  tone?: ToneValue | 'subdued';
  style?: CSSProperties;
}

export type {
  // Props
  AccordionProps,
  ConnectedItemsProps,
  CustomDropZoneProps,
  CustomInlineErrorProps,
  CustomSelectProps,
  CustomTabsProps,
  CustomTextfieldProps,
  CustomTimepickerProps,
  ErrorBannerProps,
  PageLayoutProps,
  PopoverDateFieldProps,
  TypographyProps,

  // States
  ConnectedItemsState,

  // Base Types
  BannerState,
  PageAction
};
