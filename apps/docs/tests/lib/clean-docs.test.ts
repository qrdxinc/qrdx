// The docs in the clean look (styles/clean-docs.css on the foundation's
// clean.css): the root is in the .qx-clean scope with the clean faces and
// nothing else, the header and theme switch are the docs' own slots, the
// index marks one section at a time (and collapses under the header on
// phones), and the sheet keeps the language's rules: square corners, colours
// from the tokens, the standard backdrop-filter only, no `transition: all`,
// no ease-in, edge fades only where scroll timelines exist.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const docs = path.resolve(import.meta.dirname, "../..");
const read = (file: string) => readFileSync(path.join(docs, file), "utf8");

const sheet = read("styles/clean-docs.css");
/** The sheet without comments, so the rules below test what ships. */
const css = sheet.replace(/\/\*[\s\S]*?\*\//g, "");
const styles = read("styles/styles.css");

/** Every source file of the docs app that ships (components, app, lib). */
function sources(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(path.join(docs, dir))) {
    const file = path.join(dir, name);
    if (statSync(path.join(docs, file)).isDirectory())
      out.push(...sources(file));
    else if (/\.(ts|tsx)$/.test(name)) out.push(file);
  }
  return out;
}

describe("the docs' root", () => {
  it("puts .qx-clean and the clean faces on <html>", () => {
    const root = read("components/root-document.tsx");
    expect(root).toContain(
      'import { cleanFonts } from "@repo/design-system/lib/clean-fonts";',
    );
    expect(root).toMatch(/cleanFonts,\s*"qx-clean /);
  });

  it("loads the foundation, then the docs' sheet", () => {
    const foundation = styles.indexOf(
      '@import "@repo/design-system/styles/clean.css";',
    );
    const own = styles.indexOf('@import "./clean-docs.css";');
    expect(foundation).toBeGreaterThan(-1);
    expect(own).toBeGreaterThan(foundation);
    // after fumadocs' own CSS, so the docs' rules win
    expect(own).toBeGreaterThan(
      styles.indexOf('@import "fumadocs-openapi/css/preset.css";'),
    );
  });

  it("loads no Mona Sans or Geist", () => {
    const loaders = ["app", "components", "lib"]
      .flatMap(sources)
      .filter((file) => /Mona_Sans|Geist(_Mono)?\(/.test(read(file)));
    expect(loaders).toEqual([]);
  });
});

describe("the layout's slots", () => {
  it("uses the docs' header, theme switch and search triggers", () => {
    const layout = read("components/chat/layout.tsx");
    expect(layout).toMatch(/header: DocsHeader/);
    expect(layout).toMatch(/themeSwitch: DocsThemeSwitch/);
    expect(layout).toMatch(
      /searchTrigger: \{ sm: SearchAndAskSmall, full: SearchAndAskFull \}/,
    );
    // with or without the assistant
    expect(layout.match(/cleanSlots\(props\.slots\)/g)).toHaveLength(2);
  });

  it("marks the open section tab for assistive tech, not by a class", () => {
    expect(read("components/docs/docs-header.tsx")).toMatch(
      /aria-current=\{isSelected \? "page" : undefined\}/,
    );
    expect(css).toMatch(/\.dx-tab\[aria-current="page"\]/);
  });
});

describe("On this page", () => {
  const page = read("app/docs/[[...slug]]/page.tsx");

  it("marks one section at a time, in fumadocs' plain style", () => {
    expect(page).toMatch(
      /tableOfContent=\{\{ style: "normal", single: true \}\}/,
    );
    expect(page).toMatch(/tableOfContentPopover=\{\{ style: "normal" \}\}/);
  });

  it("draws the section being read with the blue on its hairline", () => {
    expect(css).toMatch(
      /:is\(#nd-toc, \[data-toc-popover-content\]\) a\[data-active="true"\] \{[^}]*border-inline-start-color: var\(--hc-blue\);/,
    );
  });

  it("collapses under the header on phones, naming the section being read", () => {
    // fumadocs' popover (sticky under the header below xl) in the site's
    // look: its progress ring hidden, the blue square before the name.
    expect(css).toMatch(
      /\[data-toc-popover-trigger\] > svg\[role="progressbar"\] \{\s*display: none;/,
    );
    expect(css).toMatch(
      /\[data-toc-popover-trigger\]::before \{[^}]*background: var\(--hc-blue\);/,
    );
  });
});

describe("clean-docs.css", () => {
  it("writes backdrop-filter unprefixed only", () => {
    // Lightning CSS adds the prefixed line itself and keeps only that one
    // when both are written (the foundation's test says why).
    expect(css).toMatch(/\bbackdrop-filter\s*:/);
    expect(css).not.toMatch(/-webkit-backdrop-filter\s*:/);
  });

  it("keeps every corner square", () => {
    const radii = [...css.matchAll(/border-radius\s*:\s*([^;]+);/g)].map(
      (match) => match[1]?.trim(),
    );
    expect(radii.length).toBeGreaterThan(0);
    expect(radii.filter((value) => value !== "0")).toEqual([]);
  });

  it("takes its colours from the tokens", () => {
    // white and black for masks and the code on white; the 404 code's ink
    const hexes = [...css.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((match) =>
      match[0].toLowerCase(),
    );
    const others = hexes.filter(
      (hex) => !["#000", "#fff", "#0b0b0c"].includes(hex),
    );
    expect(others).toEqual([]);
  });

  it("never transitions everything or eases in", () => {
    expect(css).not.toMatch(/transition\s*:\s*all\b/);
    expect(css).not.toMatch(/\bease-in\b(?!-out)/);
  });

  it("drives the edge fades by scroll timelines only where they exist", () => {
    const supports = css.indexOf("@supports (animation-timeline: scroll())");
    expect(supports).toBeGreaterThan(-1);
    const timelines = [...css.matchAll(/animation-timeline\s*:/g)].map(
      (match) => match.index ?? 0,
    );
    expect(timelines.length).toBeGreaterThan(0);
    for (const at of timelines) expect(at).toBeGreaterThan(supports);
  });
});
