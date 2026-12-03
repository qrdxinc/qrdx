// Custom CSS on hosted pages (ee/white-label): scoped to the page, nothing
// that loads files or escapes the <style> tag.
import assert from "node:assert/strict";
import { createTranslator } from "next-intl";
import { describe, it } from "vitest";
import { CUSTOM_CSS_ERRORS, scopeCustomCss } from "@/ee/white-label/custom-css";
import en from "@/messages/en.json";

const scoped = (css: string) => {
  const result = scopeCustomCss(css, "#p");
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.css;
};
const rejected = (css: string) => {
  const result = scopeCustomCss(css, "#p");
  assert.equal(result.ok, false, `expected "${css}" to be rejected`);
  return result.ok ? "" : result.error;
};

describe("scopeCustomCss", () => {
  it("prefixes every selector with the scope", () => {
    assert.equal(
      scoped("h1, .lp-block > a:hover { color: red; font-weight: 700 }"),
      "#p h1, #p .lp-block > a:hover { color: red; font-weight: 700 }",
    );
  });

  it("keeps sibling combinators inside the scope and nth-child formulas", () => {
    assert.equal(
      scoped("li:nth-child(2n+1) ~ li { opacity: .8 }"),
      "#p li:nth-child(2n+1) ~ li { opacity: .8 }",
    );
  });

  it("scopes rules inside @media and keeps @keyframes", () => {
    assert.equal(
      scoped(
        "@media (max-width: 400px) { a { padding: 0 } } @keyframes pop { from { opacity: 0 } 50% { opacity: .5 } to { opacity: 1 } }",
      ),
      "@media (max-width: 400px) { #p a { padding: 0 } }\n@keyframes pop { from { opacity: 0 } 50% { opacity: .5 } to { opacity: 1 } }",
    );
  });

  it("allows custom properties, !important and strings with semicolons", () => {
    assert.equal(
      scoped('a::after { --x: 2px; content: "a;b" !important }'),
      '#p a::after { --x: 2px; content: "a;b" !important }',
    );
  });

  it("strips comments", () => {
    assert.equal(
      scoped("/* hi */ p { margin: 0 } /* bye"),
      "#p p { margin: 0 }",
    );
  });

  it("rejects HTML breakout, escapes and external resources", () => {
    rejected("</style><script>alert(1)</script>");
    rejected("a { background: url(https://evil.example/x.png) }");
    rejected("a { background: URL ( 'x' ) }");
    rejected('a { background: image-set("x.png" 1x) }');
    rejected("a { b\\61ckground: red }");
    rejected('@import "https://evil.example/x.css";');
    rejected("@font-face { font-family: x; src: local(x) }");
    rejected("a { width: expression(alert(1)) }");
    rejected("a { behavior: x }");
  });

  it("rejects selectors that could reach outside the scope", () => {
    rejected("~ footer { display: none }");
    rejected("+ * { display: none }");
    rejected("a { & ~ b { color: red } }");
    rejected("& footer { display: none }");
  });

  it("rejects unknown at-rules and malformed CSS", () => {
    rejected("@layer x { a { color: red } }");
    rejected("@scope (body) { a { color: red } }");
    rejected("a { color: red");
    rejected("a { color: red } }");
    rejected("color: red;");
    rejected("a { color }");
    rejected('a { content: "unterminated }');
    rejected(`a { color: red }${" ".repeat(10_001)}`);
  });

  it("accepts empty input", () => {
    assert.equal(scoped("   "), "");
  });

  it("says every refusal in the catalog's words too, the same in English", () => {
    const t = createTranslator({
      locale: "en",
      messages: en,
      namespace: "app.dashboard.pages.whiteLabel.cssErrors",
    });
    const inputs = [
      "</style>",
      "a { b\\61ckground: red }",
      "a { background: url(x) }",
      'a { background: image-set("x.png" 1x) }',
      "a { b: src(x) }",
      "a { width: expression(1) }",
      "a { x: javascript:1 }",
      "a { x: vbscript:1 }",
      "a { behavior: x }",
      "a { -moz-binding: x }",
      'a { content: "x }',
      ", a { color: red }",
      "a { & b { color: red } }",
      "& footer { display: none }",
      "~ footer { display: none }",
      "a { color: red",
      "a { color: red } }",
      "@ { }",
      "@layer x { a { color: red } }",
      "@keyframes 1x { from { opacity: 0 } }",
      "color: red;",
      "a { color }",
      "@keyframes pop { middle { opacity: 0 } }",
      " ".repeat(10_001),
    ];
    const codes = new Set<string>();
    for (const input of inputs) {
      const result = scopeCustomCss(input, "#p");
      assert.equal(result.ok, false, `expected "${input}" to be rejected`);
      if (result.ok) continue;
      codes.add(result.code);
      const say = t as unknown as (
        key: string,
        values: Record<string, string | number>,
      ) => string;
      assert.equal(say(result.code, result.values), result.error);
    }
    // Every message is reached, so none of them drifts unchecked.
    assert.deepEqual([...codes].sort(), Object.keys(CUSTOM_CSS_ERRORS).sort());
  });
});
