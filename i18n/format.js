// Small ICU MessageFormat formatter shared by the server (emails, app proxy), the checkout
// extension and the storefront widgets. The game uses Tolgee's own formatter instead.
//
// Supports what our Tolgee messages use: {name}, {n, plural, =0 {…} one {…} other {…}} with #,
// {x, select, a {…} other {…}}, <tag>…</tag> and ICU apostrophe quoting ('' and '{…}').
// It is deliberately tiny because checkout extensions have a strict bundle-size limit.
//
// The storefront copy (extensions/announcement-bar/assets/shopxr-i18n.js) is generated from
// this file by scripts/i18n-sync.mjs: edit this file, not that one.

const TAG_OPEN = /^<([A-Za-z][\w-]*)\s*(\/?)>/;
const TAG_CLOSE = /^<\/([A-Za-z][\w-]*)>/;

function parse(src) {
  let i = 0;

  const skipSpace = () => {
    while (i < src.length && /\s/.test(src[i])) i++;
  };

  const readUntil = (stops) => {
    const start = i;
    while (i < src.length && !stops.includes(src[i])) i++;
    return src.slice(start, i).trim();
  };

  // Parses text up to an unmatched "}" (left for the caller) or the closing tag `endTag`.
  function parseNodes(endTag, inPlural) {
    const nodes = [];
    let text = "";
    const flush = () => {
      if (text) nodes.push({ type: "text", value: text });
      text = "";
    };

    while (i < src.length) {
      const c = src[i];

      if (c === "'") {
        const next = src[i + 1];
        if (next === "'") {
          text += "'";
          i += 2;
        } else if (next === "{" || next === "}" || next === "#" || next === "<") {
          const end = src.indexOf("'", i + 1);
          text += end === -1 ? src.slice(i + 1) : src.slice(i + 1, end);
          i = end === -1 ? src.length : end + 1;
        } else {
          text += c;
          i++;
        }
        continue;
      }

      if (c === "{") {
        flush();
        i++;
        nodes.push(parseArgument(inPlural));
        continue;
      }

      if (c === "}") break;

      if (c === "#" && inPlural) {
        flush();
        nodes.push({ type: "pound" });
        i++;
        continue;
      }

      if (c === "<") {
        const rest = src.slice(i);
        const close = TAG_CLOSE.exec(rest);
        if (close) {
          i += close[0].length;
          if (close[1] === endTag) {
            flush();
            return nodes;
          }
          continue; // stray closing tag: drop it
        }
        const open = TAG_OPEN.exec(rest);
        if (open) {
          flush();
          i += open[0].length;
          const children = open[2] ? [] : parseNodes(open[1], inPlural);
          nodes.push({ type: "tag", name: open[1], children });
          continue;
        }
      }

      text += c;
      i++;
    }

    flush();
    return nodes;
  }

  function parseArgument(inPlural) {
    skipSpace();
    const name = readUntil([",", "}"]);
    if (src[i] === "}") {
      i++;
      return { type: "arg", name };
    }

    i++; // ","
    skipSpace();
    const kind = readUntil([",", "}"]);

    if (kind !== "plural" && kind !== "selectordinal" && kind !== "select") {
      // number, date, …: skip the style and show the plain value.
      let depth = 1;
      while (i < src.length && depth > 0) {
        if (src[i] === "{") depth++;
        if (src[i] === "}") depth--;
        i++;
      }
      return { type: "arg", name };
    }

    i++; // ","
    const options = {};
    let offset = 0;
    for (;;) {
      skipSpace();
      if (i >= src.length) break;
      if (src[i] === "}") {
        i++;
        break;
      }
      const selector = readUntil(["{", " ", "\n", "\t", "}"]);
      if (selector.startsWith("offset:")) {
        offset = Number(selector.slice(7)) || 0;
        continue;
      }
      skipSpace();
      if (src[i] !== "{") break;
      i++;
      options[selector] = parseNodes(null, kind !== "select" || inPlural);
      i++; // "}"
    }

    return { type: kind === "select" ? "select" : "plural", name, options, offset, ordinal: kind === "selectordinal" };
  }

  return parseNodes(null, false);
}

const parseCache = new Map();
const parseCached = (message) => {
  let ast = parseCache.get(message);
  if (!ast) {
    ast = parse(message);
    parseCache.set(message, ast);
  }
  return ast;
};

function evaluate(nodes, params, locale, poundValue, out) {
  for (const node of nodes) {
    switch (node.type) {
      case "text":
        out.push(node.value);
        break;
      case "arg": {
        const value = params[node.name];
        out.push(value === undefined || value === null ? "" : String(value));
        break;
      }
      case "pound":
        out.push(poundValue === undefined ? "#" : new Intl.NumberFormat(locale).format(poundValue));
        break;
      case "plural": {
        const n = Number(params[node.name]) - node.offset;
        const exact = node.options[`=${Number(params[node.name])}`];
        let category = "other";
        try {
          category = new Intl.PluralRules(locale, { type: node.ordinal ? "ordinal" : "cardinal" }).select(n);
        } catch {
          category = n === 1 ? "one" : "other";
        }
        const chosen = exact ?? node.options[category] ?? node.options.other ?? [];
        evaluate(chosen, params, locale, n, out);
        break;
      }
      case "select": {
        const chosen = node.options[String(params[node.name])] ?? node.options.other ?? [];
        evaluate(chosen, params, locale, poundValue, out);
        break;
      }
      case "tag": {
        const children = [];
        evaluate(node.children, params, locale, poundValue, children);
        out.push({ tag: node.name, children });
        break;
      }
    }
  }
  return out;
}

// Joins neighbouring strings so callers get [ "text", { tag, children }, "text" ].
function compact(parts) {
  const result = [];
  for (const part of parts) {
    const item = typeof part === "string" ? part : { tag: part.tag, children: compact(part.children) };
    if (typeof item === "string" && typeof result[result.length - 1] === "string") {
      result[result.length - 1] += item;
    } else if (item !== "") {
      result.push(item);
    }
  }
  return result;
}

/**
 * Formats an ICU message into parts: strings and `{ tag, children }` for <tag>…</tag>.
 * @param {string} message
 * @param {Record<string, unknown>} [params]
 * @param {string} [locale]
 * @returns {Array<string | { tag: string, children: Array<any> }>}
 */
export function formatParts(message, params = {}, locale = "en") {
  return compact(evaluate(parseCached(message), params, locale, undefined, []));
}

/** Plain text: tags are dropped, their content kept. */
export function formatText(message, params = {}, locale = "en") {
  const toText = (parts) =>
    parts.map((p) => (typeof p === "string" ? p : toText(p.children))).join("");
  return toText(formatParts(message, params, locale));
}

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * HTML string: text and parameters are escaped; each <tag> is rendered by `tags[tag](innerHtml)`
 * (tags without a renderer keep only their content).
 */
export function formatHtml(message, params = {}, locale = "en", tags = {}) {
  const toHtml = (parts) =>
    parts
      .map((p) => {
        if (typeof p === "string") return escapeHtml(p);
        const inner = toHtml(p.children);
        return tags[p.tag] ? tags[p.tag](inner) : inner;
      })
      .join("");
  return toHtml(formatParts(message, params, locale));
}
