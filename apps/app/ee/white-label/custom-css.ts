// Custom CSS for hosted pages (Business; ee/white-label, under the QRdx
// commercial licence). Owners write plain CSS; it is validated on save and
// re-scoped on render so it can only style the page's own content:
// - every selector is prefixed with the page scope (descendants only), and a
//   selector may not start with a sibling combinator or use `&` nesting;
// - only @media, @supports, @container and @keyframes at-rules are allowed;
// - no external resources (url(), image-set(), @import, @font-face) and no
//   legacy script hooks (expression(), behavior, -moz-binding);
// - no `<` or backslash escapes, so the result is safe inside <style>.
// The renderer gives the scope element `contain: paint`, so even fixed or
// absolutely positioned content can't cover the "Report abuse" link.

import { MAX_CUSTOM_CSS_LENGTH } from "@/components/landing/custom-css-limit";

export const CUSTOM_CSS_SCOPE = "[data-qrdx-page]";

const NESTING_AT_RULES = new Set(["media", "supports", "container"]);
const KEYFRAMES_AT_RULES = new Set(["keyframes", "-webkit-keyframes"]);

/**
 * Why CSS was refused, in English: for the API's answers and logs. The
 * editor shows the same in the person's language from
 * app.dashboard.pages.whiteLabel.cssErrors.<code> in messages/en.json, with
 * `values` as its arguments (tests/ee/white-label-css.test.ts checks the two
 * agree).
 */
export const CUSTOM_CSS_ERRORS = {
  tooLong: ({ max }: { max: number }) =>
    `Custom CSS can be up to ${max.toLocaleString("en-US")} characters`,
  lessThan: () => "The character < is not allowed",
  backslash: () => "Backslash escapes are not allowed",
  url: () => "url() is not allowed: custom CSS can't load files",
  imageSet: () => "image-set() is not allowed",
  src: () => "src() is not allowed",
  expression: () => "expression() is not allowed",
  javascript: () => "javascript: is not allowed",
  vbscript: () => "vbscript: is not allowed",
  behavior: () => "behavior is not allowed",
  mozBinding: () => "-moz-binding is not allowed",
  unterminatedString: () => "Unterminated string",
  emptySelector: () => "Empty selector",
  nestedSelector: () => "Nested selectors (&) are not supported",
  siblingStart: ({ selector }: { selector: string }) =>
    `Selector "${selector}" can't start with ~ or +`,
  missingBrace: () => "Missing }",
  nestedRules: () => "Nested rules are not supported",
  invalidDeclaration: ({ declaration }: { declaration: string }) =>
    `Invalid declaration "${declaration}"`,
  unexpectedBrace: () => "Unexpected }",
  invalidAtRule: () => "Invalid at-rule",
  atRuleNotAllowed: ({ name }: { name: string }) => `@${name} is not allowed`,
  invalidKeyframesName: () => "Invalid @keyframes name",
  expectedSelector: () => "Expected a selector followed by {",
  invalidKeyframeSelector: ({ selector }: { selector: string }) =>
    `Invalid keyframe selector "${selector}"`,
} as const;

export type CustomCssErrorCode = keyof typeof CUSTOM_CSS_ERRORS;

type ErrorValues<Code extends CustomCssErrorCode> = Parameters<
  (typeof CUSTOM_CSS_ERRORS)[Code]
>[0];

/** A refusal: the English `error`, and `code` and `values` to translate it. */
export interface CustomCssRefusal {
  ok: false;
  error: string;
  code: CustomCssErrorCode;
  values: Record<string, string | number>;
}

function refusal<Code extends CustomCssErrorCode>(
  code: Code,
  ...[values]: ErrorValues<Code> extends undefined ? [] : [ErrorValues<Code>]
): CustomCssRefusal {
  const message = (
    CUSTOM_CSS_ERRORS[code] as (values?: Record<string, unknown>) => string
  )(values as Record<string, unknown> | undefined);
  return {
    ok: false,
    error: message,
    code,
    values: (values ?? {}) as Record<string, string | number>,
  };
}

/** The codes whose message takes no values. */
type PlainCode = {
  [Code in CustomCssErrorCode]: ErrorValues<Code> extends undefined
    ? Code
    : never;
}[CustomCssErrorCode];

const FORBIDDEN: Array<[RegExp, PlainCode]> = [
  [/</, "lessThan"],
  [/\\/, "backslash"],
  [/\burl\s*\(/i, "url"],
  [/image-set\s*\(/i, "imageSet"],
  [/\bsrc\s*\(/i, "src"],
  [/expression\s*\(/i, "expression"],
  [/javascript\s*:/i, "javascript"],
  [/vbscript\s*:/i, "vbscript"],
  [/\bbehavior\s*:/i, "behavior"],
  [/-moz-binding/i, "mozBinding"],
];

export type CustomCssResult = { ok: true; css: string } | CustomCssRefusal;

class CssError extends Error {
  readonly refusal: CustomCssRefusal;
  constructor(refusal: CustomCssRefusal) {
    super(refusal.error);
    this.refusal = refusal;
  }
}

function fail<Code extends CustomCssErrorCode>(
  code: Code,
  ...rest: ErrorValues<Code> extends undefined ? [] : [ErrorValues<Code>]
): CssError {
  return new CssError(refusal(code, ...rest));
}

/** Index of the next top-level `stop` character, skipping strings, (), []. */
function scanUntil(text: string, from: number, stops: string): number {
  let depth = 0;
  let quote: string | null = null;
  for (let i = from; i < text.length; i++) {
    const char = text[i] as string;
    if (quote) {
      if (char === quote) quote = null;
      else if (char === "\n") throw fail("unterminatedString");
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (char === "(" || char === "[") depth++;
    else if (char === ")" || char === "]") depth = Math.max(0, depth - 1);
    else if (depth === 0 && stops.includes(char)) return i;
  }
  if (quote) throw fail("unterminatedString");
  return -1;
}

function splitTopLevel(text: string, separator: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (;;) {
    const index = scanUntil(text, start, separator);
    if (index === -1) {
      parts.push(text.slice(start));
      return parts;
    }
    parts.push(text.slice(start, index));
    start = index + 1;
  }
}

function scopeSelector(selectorList: string, scope: string): string {
  return splitTopLevel(selectorList, ",")
    .map((raw) => {
      const selector = raw.trim().replace(/\s+/g, " ");
      if (!selector) throw fail("emptySelector");
      if (selector.includes("&")) {
        throw fail("nestedSelector");
      }
      if (/^[~+]/.test(selector)) {
        throw fail("siblingStart", { selector });
      }
      return `${scope} ${selector}`;
    })
    .join(", ");
}

function readDeclarations(text: string, from: number): [string, number] {
  const end = scanUntil(text, from, "{}");
  if (end === -1) throw fail("missingBrace");
  if (text[end] === "{") {
    throw fail("nestedRules");
  }
  const body = splitTopLevel(text.slice(from, end), ";")
    .map((declaration) => declaration.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .map((declaration) => {
      if (
        !/^(?:--[a-zA-Z0-9_-]+|-?[a-zA-Z][a-zA-Z0-9-]*)\s*:/.test(declaration)
      ) {
        throw fail("invalidDeclaration", {
          declaration: declaration.slice(0, 40),
        });
      }
      return declaration;
    })
    .join("; ");
  return [body, end + 1];
}

function parseRules(
  text: string,
  from: number,
  scope: string | null,
  nested: boolean,
): [string[], number] {
  const out: string[] = [];
  let i = from;
  for (;;) {
    while (i < text.length && /\s/.test(text[i] as string)) i++;
    if (i >= text.length) {
      if (nested) throw fail("missingBrace");
      return [out, i];
    }
    if (text[i] === "}") {
      if (!nested) throw fail("unexpectedBrace");
      return [out, i + 1];
    }

    if (text[i] === "@") {
      const name = /^@([a-zA-Z-]+)/.exec(text.slice(i))?.[1]?.toLowerCase();
      if (!name) throw fail("invalidAtRule");
      const open = scanUntil(text, i, "{;}");
      if (open === -1 || text[open] !== "{") {
        throw fail("atRuleNotAllowed", { name });
      }
      const prelude = text
        .slice(i + name.length + 1, open)
        .trim()
        .replace(/\s+/g, " ");
      if (NESTING_AT_RULES.has(name) && scope) {
        const [children, next] = parseRules(text, open + 1, scope, true);
        out.push(`@${name} ${prelude} { ${children.join(" ")} }`);
        i = next;
      } else if (KEYFRAMES_AT_RULES.has(name) && scope) {
        if (!/^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(prelude)) {
          throw fail("invalidKeyframesName");
        }
        const [frames, next] = parseRules(text, open + 1, null, true);
        out.push(`@${name} ${prelude} { ${frames.join(" ")} }`);
        i = next;
      } else {
        throw fail("atRuleNotAllowed", { name });
      }
      continue;
    }

    const open = scanUntil(text, i, "{};");
    if (open === -1 || text[open] !== "{") {
      throw fail("expectedSelector");
    }
    const rawSelector = text.slice(i, open);
    const selector = scope
      ? scopeSelector(rawSelector, scope)
      : rawSelector.trim();
    if (
      !scope &&
      !/^(?:from|to|\d{1,3}(?:\.\d+)?%)(?:\s*,\s*(?:from|to|\d{1,3}(?:\.\d+)?%))*$/i.test(
        selector,
      )
    ) {
      throw fail("invalidKeyframeSelector", { selector });
    }
    const [body, next] = readDeclarations(text, open + 1);
    out.push(`${selector} { ${body} }`);
    i = next;
  }
}

/**
 * Validates owner CSS and rewrites it so every rule applies only inside
 * `scope`. Returns a user-facing error for anything outside the safe subset.
 */
export function scopeCustomCss(
  input: string,
  scope: string = CUSTOM_CSS_SCOPE,
): CustomCssResult {
  if (input.length > MAX_CUSTOM_CSS_LENGTH) {
    return refusal("tooLong", { max: MAX_CUSTOM_CSS_LENGTH });
  }
  const css = input.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, " ");
  for (const [pattern, code] of FORBIDDEN) {
    if (pattern.test(css)) return refusal(code);
  }
  try {
    const [rules] = parseRules(css, 0, scope, false);
    return { ok: true, css: rules.join("\n") };
  } catch (error) {
    if (error instanceof CssError) return error.refusal;
    throw error;
  }
}
