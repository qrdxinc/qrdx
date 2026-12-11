// Right to left (issue #376). The app lays out with logical utilities (ms-*,
// ps-*, inset-s-*, text-start, border-e, rounded-s…), which follow the
// page's direction by themselves, so Arabic and Hebrew mirror without
// rtl: overrides. This fails on a physical one (ml-*, pl-*, left-*,
// text-left, border-r, rounded-l…) in any string of the code the
// translated pages and the signed-in app are built from, so a new one
// can't slip in. Centring (left-1/2) is fine, and so are classes under the
// rtl: and ltr: variants.
//
// ALLOWED lists the ones left physical on purpose, each with why. An entry
// that no longer matches anything fails too, so the list stays true.
// packages/design-system/components/ui stays as shadcn ships it; its
// right-to-left rules are in packages/design-system/styles/rtl.css.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const APP = join(import.meta.dirname, "..", "..");
const REPO = join(APP, "..", "..");

const FOLDERS = [
  join(APP, "app"),
  join(APP, "components"),
  join(APP, "ee"),
  join(APP, "lib"),
  join(REPO, "packages", "analytics", "consent"),
];

/** A class with a physical side: margin, padding, inset, text-align, border, radius, float, scroll margin and padding. */
const PHYSICAL =
  /^(?:[^\s:]*:)*!?-?(m[lr]-.+|p[lr]-.+|left-.+|right-.+|text-(left|right)|border-[lr](-.+)?|rounded-([lr]|tl|tr|bl|br)(-.+)?|float-(left|right)|clear-(left|right)|scroll-[mp][lr]-.+)!?$/;
/** Centred with left-1/2 and a translate: the same either way. */
const CENTRED = /(^|:)-?(left|right)-(1\/2|\[50%\])!?$/;
const DIRECTIONAL_VARIANT = /(^|:)(rtl|ltr):/;

/**
 * Customers' hosted pages (/p/<slug>, components/landing/render.tsx) are
 * left to right in every language, and their markup must stay as it was
 * (tests/lib/landing-render-compat.test.tsx). In the app they're shown
 * inside dir="ltr" previews. The blocks' *-editor.tsx files are app UI.
 */
function isHostedPageCode(file: string): boolean {
  if (file === "apps/app/components/landing/pixels.tsx") return true;
  if (file === "apps/app/components/landing/video-facade.tsx") return true;
  return (
    file.startsWith("apps/app/lib/landing/blocks/") &&
    !file.endsWith("-editor.tsx")
  );
}

/** "<file> <class>": the physical classes kept on purpose. */
const ALLOWED: Record<string, string> = {
  // Words, not classes.
  "apps/app/lib/plugins.ts right-click":
    "the Chrome extension's description: its right-click menu",
  "apps/app/components/ui/hero-video-dialog.tsx left-in-right-out":
    "the name of one of the dialog's animations",
  // Drawings: their parts sit where the picture puts them.
  "apps/app/components/help/hint-visual.tsx left-0":
    "a sheet's crop marks at its four corners; the file formats' stacked sheets; the print-bleed legend",
  "apps/app/components/help/hint-visual.tsx left-4":
    "crop marks at the sheet's four corners",
  "apps/app/components/help/hint-visual.tsx right-0":
    "crop marks at the sheet's four corners",
  "apps/app/components/help/hint-visual.tsx right-4":
    "crop marks at the sheet's four corners",
  "apps/app/components/help/hint-visual.tsx left-1.5":
    "the print-bleed legend, placed on the drawing",
  "apps/app/components/editor/ai/loading-logo.tsx left-0":
    "the logo's squares, drawn at fixed corners",
  "apps/app/components/editor/ai/loading-logo.tsx right-0":
    "the logo's squares, drawn at fixed corners",
  "apps/app/components/mockups/phone-frame.tsx -left-[0.9cqw]":
    "the phone's side buttons (the frame is dir=ltr)",
  "apps/app/components/mockups/phone-frame.tsx -right-[0.9cqw]":
    "the phone's side buttons (the frame is dir=ltr)",
  "apps/app/components/mockups/phone-frame.tsx rounded-l-[0.6cqw]":
    "the phone's side buttons (the frame is dir=ltr)",
  "apps/app/components/mockups/phone-frame.tsx rounded-r-[0.6cqw]":
    "the phone's side buttons (the frame is dir=ltr)",
  "apps/app/components/landing/template-preview.tsx left-0":
    "a hosted page scaled from its top-left corner (the preview is dir=ltr)",
  "apps/app/components/community/item-card.tsx left-[47%]":
    "a phone and a code arranged on the card's picture",
  "apps/app/components/community/item-card.tsx left-[10%]":
    "a phone and a code arranged on the card's picture",
  "apps/app/app/(app)/(home)/community/[type]/[slug]/page.tsx left-[54%]":
    "a phone placed on the design's picture",
  "apps/app/components/community/try-it.tsx left-[7%]":
    "a code placed on the design's picture",
  "apps/app/components/community/type-previews.tsx left-0":
    "a swatch cropped from its top-left corner",
  // Positioned from script with physical numbers.
  "apps/app/components/fx/grid-lines.tsx left-0":
    "the spotlight, moved with translate from pointer coordinates",
  "apps/app/components/seasonal/ghost.tsx left-0":
    "moved with translate from measured positions",
  "apps/app/components/seasonal/rope.tsx left-0":
    "the rope and its charm, drawn from measured positions",
  // Composing ui/carousel, whose own -ml-4 a logical margin wouldn't replace.
  "apps/app/components/carousel.tsx -ml-2": "replaces ui/carousel's -ml-4",
  "apps/app/components/carousel.tsx md:-ml-4": "replaces ui/carousel's -ml-4",
};

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "node_modules" ? [] : sourceFiles(path);
    }
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [path]
      : [];
  });
}

/** Every string (and template-literal part) in a file. */
function strings(file: string, source: string): string[] {
  const kind = file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const tree = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    false,
    kind,
  );
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      found.push(node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

function physicalClasses(): Set<string> {
  const found = new Set<string>();
  for (const path of FOLDERS.flatMap(sourceFiles)) {
    const file = relative(REPO, path);
    if (isHostedPageCode(file)) continue;
    const source = readFileSync(path, "utf8");
    for (const text of strings(file, source)) {
      for (const token of text.split(/\s+/)) {
        if (!PHYSICAL.test(token)) continue;
        if (CENTRED.test(token) || DIRECTIONAL_VARIANT.test(token)) continue;
        found.add(`${file} ${token}`);
      }
    }
  }
  return found;
}

/**
 * "<file>": <th> elements whose alignment comes from a variable, with why.
 * Every other <th> names its own text-start, text-end or text-center: the
 * browser centres a <th> whose parent's text-align is `start` (the
 * initial value), so text-start on the table, the logical text-left, no
 * longer lines its header cells up with the cells below.
 */
const TH_ALIGNED_ELSEWHERE: Record<string, string> = {
  "apps/app/app/(app)/dashboard/codes/[id]/_components/precise-locations-table.tsx":
    "the sortable headers take text-end from each COLUMNS entry's className",
};

const TH_ALIGNMENT = /(^|[\s:])text-(start|end|center)(\s|$)/;

/** "<file>:<line>" of each <th> without its own alignment. */
function unalignedHeaderCells(): string[] {
  const found: string[] = [];
  for (const path of FOLDERS.flatMap(sourceFiles)) {
    if (!path.endsWith(".tsx")) continue;
    const file = relative(REPO, path);
    if (isHostedPageCode(file) || file in TH_ALIGNED_ELSEWHERE) continue;
    const source = readFileSync(path, "utf8");
    if (!source.includes("<th")) continue;
    const tree = ts.createSourceFile(
      file,
      source,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const visit = (node: ts.Node) => {
      if (
        (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
        node.tagName.getText(tree) === "th"
      ) {
        const className = node.attributes.properties.find(
          (attribute) =>
            ts.isJsxAttribute(attribute) &&
            attribute.name.getText(tree) === "className",
        );
        const text: string[] = [];
        const collect = (child: ts.Node) => {
          if (
            ts.isStringLiteral(child) ||
            ts.isNoSubstitutionTemplateLiteral(child) ||
            ts.isTemplateHead(child) ||
            ts.isTemplateMiddle(child) ||
            ts.isTemplateTail(child)
          ) {
            text.push(child.text);
          }
          ts.forEachChild(child, collect);
        };
        if (className) collect(className);
        if (!text.some((part) => TH_ALIGNMENT.test(part))) {
          const { line } = tree.getLineAndCharacterOfPosition(
            node.getStart(tree),
          );
          found.push(`${file}:${line + 1}`);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  return found;
}

describe("right to left: logical utilities", () => {
  const found = physicalClasses();

  it("gives every table header cell its own alignment", () => {
    expect(
      unalignedHeaderCells(),
      "Add text-start (or text-end, text-center) to the <th> itself",
    ).toEqual([]);
  });

  it("uses no physical left/right utility outside the allowed list", () => {
    const unexpected = [...found].filter((entry) => !(entry in ALLOWED));
    expect(
      unexpected,
      "Use the logical utility (ms-/me-, ps-/pe-, inset-s-/inset-e-, text-start/end, border-s/e, rounded-s/e), or add the class to ALLOWED with why",
    ).toEqual([]);
  });

  it("has no stale allowed entries", () => {
    const stale = Object.keys(ALLOWED).filter((entry) => !found.has(entry));
    expect(stale).toEqual([]);
  });

  it("recognises physical classes and leaves logical ones alone", () => {
    for (const token of [
      "ml-2",
      "-mr-1",
      "pl-4",
      "md:pr-[7.75rem]",
      "left-0",
      "-right-12",
      "text-left",
      "sm:text-right",
      "border-l",
      "border-r-0",
      "rounded-l-md",
      "rounded-tr-lg",
      "scroll-pl-4",
    ]) {
      expect(PHYSICAL.test(token), token).toBe(true);
    }
    for (const token of [
      "ms-2",
      "-me-1",
      "ps-4",
      "inset-s-0",
      "-inset-e-12",
      "text-start",
      "border-s",
      "rounded-e-md",
      "rounded-ss-lg",
      "scroll-ps-4",
      "mx-auto",
    ]) {
      expect(PHYSICAL.test(token), token).toBe(false);
    }
    expect(CENTRED.test("left-1/2")).toBe(true);
    expect(DIRECTIONAL_VARIANT.test("rtl:left-2")).toBe(true);
  });
});
