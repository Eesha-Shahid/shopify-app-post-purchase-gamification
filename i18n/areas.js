// Which keys each customer-facing part uses (key prefixes). The server sends each part only
// its own keys, in the shop's language with English filling any gaps.
export const AREAS = {
  checkout: ["thankYou.", "checkoutProgress."],
  storefront: ["common.previewPrefix", "cartProgress.", "gameBar.", "iconWidget."],
  email: ["common.greeting", "discountCode.", "customPrize.", "campaignLink."],
};

/**
 * Flattens nested messages to { "a.b": "text" }.
 * @param {Record<string, unknown>} tree
 * @param {string} [prefix]
 * @param {Record<string, string>} [out]
 * @returns {Record<string, string>}
 */
export function flattenMessages(tree, prefix = "", out = {}) {
  for (const [key, value] of Object.entries(tree)) {
    if (value && typeof value === "object") {
      flattenMessages(/** @type {Record<string, unknown>} */ (value), `${prefix}${key}.`, out);
    }
    else out[`${prefix}${key}`] = String(value);
  }
  return out;
}

/**
 * Keeps the keys that start with one of `prefixes`.
 * @param {Record<string, string>} flat
 * @param {string[]} prefixes
 * @returns {Record<string, string>}
 */
export function pickMessages(flat, prefixes) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const [key, value] of Object.entries(flat)) {
    if (prefixes.some((p) => key === p || key.startsWith(p))) out[key] = value;
  }
  return out;
}
