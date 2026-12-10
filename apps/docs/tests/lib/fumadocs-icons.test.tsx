// fumadocs-ui's and fumadocs-openapi's icons drawn with iconsax: next.config.ts
// runs lib/fumadocs-icons-loader.cjs on those two packages' built files, which
// points their lucide-react imports at lib/fumadocs-icons.tsx. A name that
// module doesn't export would fail the build, so this lists every name the
// installed packages import and fails first, on the upgrade that adds one.
import { readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import * as icons from "@/lib/fumadocs-icons";

const docs = path.resolve(import.meta.dirname, "../..");
const require = createRequire(import.meta.url);
const loader = require(path.join(docs, "lib/fumadocs-icons-loader.cjs")) as {
  (source: string): string;
  FUMADOCS_ICONS: string;
};

/** Every built .js file of an installed package. */
function builtFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) out.push(...builtFiles(file));
    else if (name.endsWith(".js")) out.push(file);
  }
  return out;
}

const LUCIDE_IMPORT = /import\s*\{([^}]*)\}\s*from\s*["']lucide-react["']/g;

/** The names a package imports from lucide-react, `A as B` read as A. */
function lucideNames(pkg: string): Set<string> {
  const dist = path.join(
    realpathSync(path.join(docs, "node_modules", pkg)),
    "dist",
  );
  const names = new Set<string>();
  for (const file of builtFiles(dist)) {
    for (const match of readFileSync(file, "utf8").matchAll(LUCIDE_IMPORT)) {
      for (const part of match[1].split(",")) {
        const name = part.trim().split(/\s+as\s+/)[0];
        if (name) names.add(name);
      }
    }
  }
  return names;
}

describe("fumadocs' icons", () => {
  for (const pkg of ["fumadocs-ui", "fumadocs-openapi"]) {
    it(`has every icon ${pkg} imports from lucide-react`, () => {
      const names = lucideNames(pkg);
      expect(names.size).toBeGreaterThan(0);
      const missing = [...names].filter((name) => !(name in icons));
      expect(missing).toEqual([]);
    });
  }

  it("draws each with iconsax, keeping lucide's classes", () => {
    for (const [name, Icon] of Object.entries(icons)) {
      const svg = renderToStaticMarkup(<Icon className="size-4" />);
      expect(svg, name).toMatch(/^<svg /);
      expect(svg, name).toMatch(/class="[^"]*\blucide lucide-[a-z0-9-]+\b/);
      expect(svg, name).toContain("size-4");
      // lucide draws a 2px stroke on its root <svg>; the iconsax set draws 1.5
      // on its paths
      expect(svg, name).not.toMatch(/^<svg[^>]*stroke-width="2"/);
    }
  });

  it("hides an icon from assistive tech unless it has a label", () => {
    expect(renderToStaticMarkup(<icons.Copy />)).toContain(
      'aria-hidden="true"',
    );
    const labelled = renderToStaticMarkup(<icons.Copy aria-label="Copy" />);
    expect(labelled).not.toContain("aria-hidden");
    expect(labelled).toContain('aria-label="Copy"');
  });

  it("rewrites only the bare lucide-react specifier", () => {
    const to = `"${loader.FUMADOCS_ICONS}"`;
    expect(loader('import { X } from "lucide-react";')).toBe(
      `import { X } from ${to};`,
    );
    expect(loader("import{Check as C}from'lucide-react'")).toBe(
      `import{Check as C}from${to}`,
    );
    const others = [
      'import { cn } from "../utils/cn.js";',
      'import x from "lucide-react/dynamic";',
      'const s = "lucide-react is drawn here";',
    ];
    for (const source of others) expect(loader(source)).toBe(source);
  });

  it("is wired into the docs' Turbopack config", () => {
    const config = readFileSync(path.join(docs, "next.config.ts"), "utf8");
    expect(config).toContain(
      `"${loader.FUMADOCS_ICONS}": "./lib/fumadocs-icons.tsx"`,
    );
    expect(config).toContain('loaders: ["./lib/fumadocs-icons-loader.cjs"]');
  });
});
