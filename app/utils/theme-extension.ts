export type ThemeActivationStatus = "active" | "available" | "unavailable";

export type SetupKind = "app_block" | "app_embed" | "checkout_extension";

type ThemeActivation = {
  handle: string;
  name: string;
  target: "section" | "head" | "body" | "compliance_head";
  status: ThemeActivationStatus;
  activations: Array<{
    target: string;
    themeId: string;
  }>;
};

type UiExtensionActivation = {
  target: string;
};

export type ExtensionInfo = {
  handle: string;
  type: "ui_extension" | "theme_app_extension";
  activations: ThemeActivation[] | UiExtensionActivation[];
};

export function classifyActivation(target: ThemeActivation["target"]): SetupKind {
  return target === "section" ? "app_block" : "app_embed";
}

export const STATUS_BADGE: Record<
  ThemeActivationStatus,
  { tone: "success" | "warning" | "critical"; label: string }
> = {
  active: { tone: "success", label: "Active" },
  available: { tone: "warning", label: "Not activated" },
  unavailable: { tone: "critical", label: "Unavailable" },
};

export function getAllActivationStatuses(extensions: ExtensionInfo[]) {
  const themeActivations = (extensions.filter(
    (e) => e.type === "theme_app_extension",
  ) as Array<ExtensionInfo & { activations: ThemeActivation[] }>).flatMap((e) =>
    e.activations.map((a) => ({
      extensionHandle: e.handle,
      kind: classifyActivation(a.target),
      ...a,
    })),
  );

  const checkoutExtensions = extensions.filter((e) => e.type === "ui_extension");

  return { themeActivations, checkoutExtensions };
}

export function formatHandle(handle: string): string {
  const words = handle
    .replace(/[-_]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .trim()
    .split(" ");

  return words
    .map((word, i) => (i === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(" ");
}

const KIND_DESCRIPTIONS: Record<string, string> = {
  checkout_extension: "Shows a game to customers after checkout.",
  "cart-progress": "Prompts customers to spend more for game credits on the cart page.",
  "cart-progress-auto": "Automatically prompts customers to spend more in the cart drawer.",
  "game-bar": "Reminds customers they have game credits to play.",
  "icon-widget": "Lets customers view game details and prizes.",
};

export function getActivationDescription(kind: string): string {
  return KIND_DESCRIPTIONS[kind];
}

export type CheckoutExtensionState = "placed" | "not_placed";

export function getCheckoutExtensionState(ext: ExtensionInfo): CheckoutExtensionState {
  return ext.activations && ext.activations.length > 0 ? "placed" : "not_placed";
}

// App embeds (Game Bar, Icon Widget, Drawer Credit Progress) — toggled on
// globally in the theme's App embeds panel, no page-specific placement.
export const APP_EMBED_SETUP_STEPS = [
  'Click "Open theme editor" below, or go to Online Store → Themes → Customize.',
  "In the left sidebar, click App embeds.",
  "Toggle on each item listed below.",
  "Click Save — changes go live on your storefront immediately.",
];

// App blocks (Cart Credit Progress) — placed manually in a specific
// section on a specific page (currently: Cart page, Subtotal section).
export const APP_BLOCK_SETUP_STEPS = [
  'Click "Open cart page editor" below — this opens the theme editor directly on your Cart page.',
  'Find the Subtotal section, click "Add block", then choose "Cart Credit Progress" under Apps.',
  "Drag the block above the Subtotal price so it displays correctly.",
  "Click Save — changes go live on your storefront immediately.",
];

export const CHECKOUT_SETUP_STEPS = [
  'Click "Open checkout editor" below, or go to Settings → Checkout → Customize.',
  'In the page selector at the top, switch from "Checkout" to "Thank you" (under Post purchase).',
  'Go to App blocks in the left sidebar, choose the "Post-purchase gamification" block, and add it to the page.',
  "Click Save in the checkout editor — changes go live immediately.",
];