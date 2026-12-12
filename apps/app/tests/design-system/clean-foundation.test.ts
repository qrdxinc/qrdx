// The clean look's foundation (packages/design-system/styles/clean.css and
// lib/clean-fonts.ts): the four faces exported as CSS variables, every rule
// that restyles existing parts kept inside the .qx-clean scope (so the
// signed-in app never changes), and the standard backdrop-filter only.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const designSystem = path.resolve(
  import.meta.dirname,
  "../../../../packages/design-system",
);
const css = readFileSync(path.join(designSystem, "styles/clean.css"), "utf8");
const fonts = readFileSync(
  path.join(designSystem, "lib/clean-fonts.ts"),
  "utf8",
);
const appStyles = readFileSync(
  path.resolve(import.meta.dirname, "../../styles/styles.css"),
  "utf8",
);
const globals = readFileSync(
  path.join(designSystem, "styles/globals.css"),
  "utf8",
);
const phoneFrame = readFileSync(
  path.resolve(import.meta.dirname, "../../components/mockups/phone-frame.tsx"),
  "utf8",
);

/** Every selector in the sheet, one per comma-separated entry (commas inside :is() and :not() kept). */
function selectors(source: string): string[] {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: string[] = [];
  for (const match of text.matchAll(/([^{};]+)\{/g)) {
    const prelude = (match[1] ?? "").trim();
    if (prelude.startsWith("@") || /^(from|to|\d+%)$/.test(prelude)) continue;
    let depth = 0;
    let current = "";
    for (const char of prelude) {
      if (char === "(") depth++;
      if (char === ")") depth--;
      if (char === "," && depth === 0) {
        out.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    out.push(current.trim());
  }
  return out.map((selector) => selector.replace(/\s+/g, " "));
}

describe("clean.css", () => {
  it("writes backdrop-filter unprefixed only", () => {
    // Lightning CSS adds the prefixed line itself, and keeps only that one
    // (which Chrome ignores) when both are written: the sticky header lost
    // its blur on the marketing site that way (10 Dec 2026).
    expect(css).toMatch(/\bbackdrop-filter\s*:/);
    expect(css).not.toMatch(/-webkit-backdrop-filter\s*:/);
  });

  it("restyles nothing outside .qx-clean but the kit's own hc- classes", () => {
    const all = selectors(css);
    expect(all.length).toBeGreaterThan(100);
    const outside = all.filter(
      (selector) =>
        !selector.includes(".qx-clean") &&
        // The kit's classes: only clean pages use hc- names.
        !/^(\[dir="rtl"\] )?([a-z]+)?\.hc-[a-z]/.test(selector),
    );
    expect(outside).toEqual([]);
  });

  it("declares its tokens on the scope, never on a bare :root", () => {
    const all = selectors(css);
    expect(all.some((selector) => selector === ":root")).toBe(false);
    expect(all.some((selector) => /^(html|body)\b/.test(selector))).toBe(false);
    expect(all).toContain(".qx-clean");
    expect(all).toContain(":root:has(.qx-clean)");
    // The dark values (the docs) sit under .dark or [data-theme="dark"].
    expect(all).toContain(".dark .qx-clean");
    expect(all).toContain('[data-theme="dark"] .qx-clean');
  });

  it("has the kit's light tokens and square corners", () => {
    for (const token of [
      "--hc-bg: #fff",
      "--hc-ink: #0b0b0c",
      "--hc-ink2: #3a3a40",
      "--hc-mute: #62626a",
      "--hc-dim: #8a8a92",
      "--hc-line: #e2e2e4",
      "--hc-line2: #d4d4d8",
      "--hc-node: #c4c4ca",
      "--hc-blue: #155dfc",
      "--hc-blue-h: #0f4fe0",
      "--hc-blue-t: #e8efff",
      "--radius: 0px",
      "--ease-out: cubic-bezier(0.23, 1, 0.32, 1)",
    ]) {
      expect(css).toContain(token);
    }
    // Square everywhere but a spinner, a device's own frame and a person's
    // picture (an avatar and what's drawn round it are circles)
    expect(css.replace(/\s+/g, " ")).toContain(
      '[class*="rounded"]:not( .animate-spin, [data-device], [data-device] :not(.lp-root, .lp-root *), [data-avatar], [data-avatar] *, [data-avatar-frame] ) { border-radius: 0; }',
    );
  });

  it("draws a hosted page inside a clean page as visitors see it", () => {
    const flat = css.replace(/\s+/g, " ");
    // The design system's own radius and shadows, which a page has at /p/<slug>
    const block = flat.match(/\.lp-root \{([^}]*)\}/)?.[1] ?? "";
    for (const token of ["--radius", "--shadow-sm", "--shadow-lg"]) {
      const normal = globals
        .replace(/\s+/g, " ")
        .match(new RegExp(`${token}: ([^;]+);`))?.[1];
      expect(normal, token).toBeTruthy();
      expect(block).toContain(`${token}: ${normal};`);
    }
    // The kit's corners, headings and buttons undone inside it
    expect(flat).toContain(
      '.lp-root.lp-root [class*="rounded"] { border-radius: revert-layer; }',
    );
    expect(flat).toMatch(
      /\.lp-root\.lp-root \[data-slot="button"\] \{ height: revert-layer;/,
    );
    expect(phoneFrame).toContain('data-device="phone"');
  });

  it("never cuts the frame's crossing marks", () => {
    // The marks hang 4 px past a column's (.hc-in) sides and foot, so a
    // column never scrolls or clips: a row that scrolls does it inside its
    // column (the community's tab rows).
    const app = path.resolve(import.meta.dirname, "../..");
    const clipping =
      /className="[^"]*\bhc-in\b[^"]*\boverflow-(?:x-|y-)?(?:auto|hidden|scroll|clip)\b|className="[^"]*\boverflow-(?:x-|y-)?(?:auto|hidden|scroll|clip)\b[^"]*\bhc-in\b/;
    const offenders: string[] = [];
    for (const dir of ["app", "components"]) {
      for (const file of readdirSync(path.join(app, dir), {
        recursive: true,
      })) {
        if (!String(file).endsWith(".tsx")) continue;
        const source = readFileSync(path.join(app, dir, String(file)), "utf8");
        if (clipping.test(source)) offenders.push(`${dir}/${file}`);
      }
    }
    expect(offenders).toEqual([]);
    // The page's last row (the footer's legal row) marks no crossing: its
    // line is where the page ends.
    expect(css.replace(/\s+/g, " ")).toContain(
      ".hc-row-end > .hc-in::before, .hc-row-end > .hc-in::after { display: none; }",
    );
    expect(
      readFileSync(
        path.join(app, "components/sections/footer-section.tsx"),
        "utf8",
      ),
    ).toContain('className="hc-row hc-row-end"');
  });

  it("is loaded by the app's stylesheet", () => {
    expect(appStyles).toContain(
      '@import "@repo/design-system/styles/clean.css";',
    );
  });
});

describe("clean-fonts.ts", () => {
  const faces = [
    ["Funnel_Display", "funnelDisplay", "--font-funnel-display"],
    ["Funnel_Sans", "funnelSans", "--font-funnel-sans"],
    ["Fragment_Mono", "fragmentMono", "--font-fragment-mono"],
    ["Doto", "doto", "--font-doto"],
  ] as const;

  it("exports the four faces as CSS variables, and cleanFonts with all four", () => {
    for (const [loader, name, variable] of faces) {
      expect(fonts).toMatch(
        new RegExp(
          `export const ${name} = ${loader}\\(\\{[^}]*variable: "${variable}"`,
        ),
      );
      expect(fonts).toContain(`${name}.variable`);
      // The stylesheet reads each variable, with the face's own name after it.
      expect(css).toContain(`var(${variable},`);
    }
    expect(fonts).toMatch(/export const cleanFonts = cn\(/);
  });

  it("loads them from next/font/google, latin and latin-ext (Doto latin, not preloaded)", () => {
    expect(fonts).toContain('from "next/font/google"');
    expect(fonts.match(/subsets: \["latin", "latin-ext"\]/g)).toHaveLength(3);
    expect(fonts).toMatch(
      /Doto\(\{\s*subsets: \["latin"\],\s*weight: "700",[\s\S]*?preload: false/,
    );
    expect(fonts).toMatch(/Fragment_Mono\(\{[\s\S]*?weight: "400"/);
  });
});
