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

// ui_extension activations only carry a target — no status, no handle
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

  // Raw ui_extension entries — not flattened. Presence of an activation
  // record (with a `target`) means the block/extension is placed; there's
  // no separate `status` field on these like there is for theme activations.
  const checkoutExtensions = extensions.filter((e) => e.type === "ui_extension");

  return { themeActivations, checkoutExtensions };
}

// Turns "game-bar" / "spin_wheel" / "postPurchaseOffer" into
// "Game bar", "Spin wheel", "Post purchase offer"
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

export const THEME_SETUP_STEPS = [
  'Click "Open theme editor" below, or go to Online Store → Themes → Customize.',
  "In the theme editor, go to App embeds (left sidebar), or add an app block to a section, then find the items listed below.",
  "Toggle the embed on, or drag the block into place, for each item you want active.",
  "Click Save in the theme editor — changes go live on your storefront immediately.",
];

export const CHECKOUT_SETUP_STEPS = [
  'Click "Open checkout editor" below, or go to Settings → Checkout → Customize.',
  'In the page selector at the top, switch from "Checkout" to "Thank you" (under Post purchase).',
  'Go to App blocks in the left sidebar, choose the "Post-purchase gamification" block, and add it to the page.',
  "Click Save in the checkout editor — changes go live immediately.",
];