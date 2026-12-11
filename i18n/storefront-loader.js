// Storefront part of shopxr-i18n.js (see scripts/i18n-sync.mjs). Usage in a block script:
//   const i18n = await window.ShopxrI18n.load();
//   el.innerHTML = i18n.html("gameBar.message", { count: 3 }, { b: (s) => `<strong>${s}</strong>` });
// formatText/formatHtml come from i18n/format.js; the sync script inlines both and the fallback.
/* global formatText, formatHtml, __FALLBACK_MESSAGES__ */
var FALLBACK_MESSAGES = __FALLBACK_MESSAGES__;
var CACHE_KEY = "shopxr-i18n";
var CACHE_MS = 5 * 60 * 1000;
var pending = null;

function createApi(language, messages) {
  var all = Object.assign({}, FALLBACK_MESSAGES, messages || {});
  var message = function (key) {
    return Object.prototype.hasOwnProperty.call(all, key) ? all[key] : key;
  };
  return {
    language: language,
    text: function (key, params) {
      return formatText(message(key), params || {}, language);
    },
    html: function (key, params, tags) {
      return formatHtml(message(key), params || {}, language, tags || {});
    },
    // Amount in the storefront's active currency, e.g. "$12.50" or "12,50 €".
    money: function (amount) {
      var currency =
        (window.Shopify &&
          window.Shopify.currency &&
          window.Shopify.currency.active) ||
        "USD";
      try {
        var digits = Number.isInteger(Number(amount)) ? 0 : 2;
        return new Intl.NumberFormat(language, {
          style: "currency",
          currency: currency,
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        }).format(amount);
      } catch (e) {
        return "$" + Number(amount).toFixed(2);
      }
    },
  };
}

function readCache() {
  try {
    var cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
    if (cached && Date.now() - cached.at < CACHE_MS) return cached;
  } catch (e) {
    // storage unavailable (private mode): skip the cache
  }
  return null;
}

async function fetchMessages() {
  var cached = readCache();
  if (cached) return createApi(cached.language, cached.messages);
  try {
    var response = await fetch("/apps/proxy?block=i18n");
    var result = await response.json();
    var data = result && result.data;
    if (data && data.language && data.messages) {
      try {
        sessionStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            at: Date.now(),
            language: data.language,
            messages: data.messages,
          }),
        );
      } catch (e) {
        // storage unavailable (private mode): skip the cache
      }
      return createApi(data.language, data.messages);
    }
  } catch (e) {
    console.error("ShopXR: failed to load translations", e);
  }
  return createApi("en", {});
}

window.ShopxrI18n = {
  load: function () {
    if (!pending) pending = fetchMessages();
    return pending;
  },
};
