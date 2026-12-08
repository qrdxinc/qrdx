// The docs tabs and URLs, built with the real fumadocs loader from
// content/docs: every docs URL that ever existed still resolves (a page or a
// redirect in lib/docs-redirects.ts), every page sits in one tab, and the
// tabs come out in order. No MDX is compiled; titles come from frontmatter.

import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import type { Node, Root } from "fumadocs-core/page-tree";
import { loader, type VirtualFile } from "fumadocs-core/source";
import { describe, expect, it } from "vitest";
import { docsTabs, filterPageTree } from "@/lib/docs-tree";
// The redirects stay in the main app, which answers them on qrdx.dev before
// it proxies the docs here: their destinations must be pages here.
import { DOCS_REDIRECTS } from "../../../app/lib/docs-redirects";

const CONTENT = join(import.meta.dirname, "../../content/docs");

/** Docs URLs before the tabs (2 Nov 2026). Never remove an entry. */
const LEGACY_URLS = [
  "/docs",
  "/docs/api-reference",
  "/docs/code-controls",
  "/docs/components/qr-code",
  "/docs/components/qr-code-card",
  "/docs/components/qr-code-download",
  "/docs/components/qr-code-generator",
  "/docs/components/qr-code-scanner",
  "/docs/components/qr-code-share-dialog",
  "/docs/components/vcard-qr-code",
  "/docs/components/wifi-qr-code",
  "/docs/custom-domains",
  "/docs/developers/build-an-integration",
  "/docs/developers/cli",
  "/docs/developers/image-api",
  "/docs/developers/mcp",
  "/docs/developers/rest-api",
  "/docs/developers/shadcn",
  "/docs/dynamic-qr-codes",
  "/docs/features/art-qr",
  "/docs/features/colors-gradients",
  "/docs/features/downloads",
  "/docs/features/frames",
  "/docs/features/logos",
  "/docs/features/patterns",
  "/docs/files",
  "/docs/forms-and-pages",
  "/docs/getting-started",
  "/docs/landing-pages",
  "/docs/migrate",
  "/docs/notifications",
  "/docs/plans-and-limits",
  "/docs/qr-detection",
  "/docs/self-hosting",
  "/docs/short-links-and-file-pickers",
  "/docs/smart-routing",
  "/docs/styles",
  "/docs/teams",
  "/docs/tracking-and-conversions",
  "/docs/usage",
  "/docs/utilities",
  "/docs/webhooks",
];

const TABS = ["Help", "Guides", "Developers"];

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

function contentFiles(): VirtualFile[] {
  return walk(CONTENT).flatMap((absolutePath): VirtualFile[] => {
    const path = relative(CONTENT, absolutePath);
    const text = readFileSync(absolutePath, "utf8");
    if (/(?:^|\/)meta(?:\.[^./]+)?\.json$/.test(path)) {
      return [{ type: "meta", path, data: JSON.parse(text) }];
    }
    if (!path.endsWith(".mdx")) return [];
    const title = /^title:\s*(.+)$/m.exec(text)?.[1]?.replace(/^"|"$/g, "");
    return [{ type: "page", path, data: { title } }];
  });
}

/** The docs, as lib/source.ts builds them. */
function buildSource() {
  return loader({ baseUrl: "/docs", source: { files: contentFiles() } });
}

const source = buildSource();
const pageUrls = new Set(source.getPages().map((page) => page.url));

const tabFolders = (tree: Root) =>
  tree.children.filter(
    (node): node is Extract<Node, { type: "folder" }> =>
      node.type === "folder" && node.root === true,
  );

function urlsIn(nodes: Node[], out: string[] = []): string[] {
  for (const node of nodes) {
    if (node.type === "page" && !node.url.startsWith("/docs")) continue;
    if (node.type === "page") out.push(node.url);
    if (node.type === "folder") {
      if (node.index) out.push(node.index.url);
      urlsIn(node.children, out);
    }
  }
  return out;
}

describe("docs URLs", () => {
  it.each(LEGACY_URLS)("%s still resolves", (url) => {
    const redirect = DOCS_REDIRECTS.find((r) => r.source === url);
    expect(pageUrls.has(url) || Boolean(redirect)).toBe(true);
  });

  it("redirects land on pages that exist", () => {
    for (const redirect of DOCS_REDIRECTS) {
      expect(pageUrls.has(redirect.destination), redirect.destination).toBe(
        true,
      );
      // Never redirect away from a page that still exists.
      expect(pageUrls.has(redirect.source), redirect.source).toBe(false);
    }
  });
});

describe("docs tabs", () => {
  const tree = source.pageTree as Root;

  it("puts the docs home first, then the three tabs in order", () => {
    expect(tree.children[0]).toMatchObject({ type: "page", url: "/docs" });
    expect(tabFolders(tree).map((tab) => tab.name)).toEqual(TABS);
    expect(tree.children).toHaveLength(1 + TABS.length);
  });

  it("lists every page in exactly one tab", () => {
    // Pages no meta.json lists end up in the fallback tree, outside the tabs.
    expect(urlsIn(tree.fallback?.children ?? [])).toEqual([]);
    const listed = tabFolders(tree).flatMap((tab) => urlsIn(tab.children));
    expect(new Set(listed).size).toBe(listed.length);
    expect(new Set([...listed, "/docs"])).toEqual(pageUrls);
  });

  it("keeps help articles in the Help tab and under /docs/help", () => {
    const help = tabFolders(tree).find((tab) => tab.name === "Help");
    const urls = urlsIn(help?.children ?? []);
    expect(urls.length).toBeGreaterThan(30);
    for (const url of urls) expect(url.startsWith("/docs/help")).toBe(true);
    const elsewhere = [...pageUrls].filter(
      (url) => url.startsWith("/docs/help") && !urls.includes(url),
    );
    expect(elsewhere).toEqual([]);
  });

  it("files guides, webhooks, SDKs and library pages under the right tab", () => {
    const tabOf = (url: string) =>
      tabFolders(tree).find((tab) => urlsIn(tab.children).includes(url))?.name;
    expect(tabOf("/docs/dynamic-qr-codes")).toBe("Guides");
    expect(tabOf("/docs/self-hosting")).toBe("Guides");
    expect(tabOf("/docs/webhooks")).toBe("Developers");
    expect(tabOf("/docs/developers/sdks")).toBe("Developers");
    expect(tabOf("/docs/developers/sdks/python")).toBe("Developers");
    expect(tabOf("/docs/getting-started")).toBe("Developers");
    expect(tabOf("/docs/developers/shadcn")).toBe("Developers");
    expect(tabOf("/docs/features/logos")).toBe("Developers");
    expect(tabOf("/docs/react-native")).toBe("Developers");
  });

  it("groups the SDKs by where they run, the overview first", () => {
    const developers = tabFolders(tree).find(
      (tab) => tab.name === "Developers",
    );
    const nodes = developers?.children ?? [];
    const start = nodes.findIndex(
      (node) => node.type === "separator" && node.name === "SDKs",
    );
    const end = nodes.findIndex(
      (node, i) => i > start && node.type === "separator",
    );
    const sdks = nodes.slice(start + 1, end);
    expect(
      sdks.map((node) => (node.type === "page" ? node.url : node.name)),
    ).toEqual([
      "/docs/developers/sdks",
      "Server-side",
      "Web",
      "Mobile",
      "/docs/developers/cli",
    ]);
    const groupUrls = (name: string) =>
      urlsIn(
        sdks.flatMap((node) =>
          node.type === "folder" && node.name === name ? node.children : [],
        ),
      );
    expect(groupUrls("Server-side")).toContain("/docs/developers/sdks/python");
    expect(groupUrls("Web")).toEqual(
      expect.arrayContaining([
        "/docs/getting-started",
        "/docs/nextjs",
        "/docs/features/logos",
        "/docs/developers/shadcn",
        "/docs/components/qr-code",
        "/docs/api-reference",
      ]),
    );
    expect(groupUrls("Mobile")).toEqual([
      "/docs/react-native",
      "/docs/developers/sdks/flutter",
    ]);
  });

  it("gives each tab a link to its first page and the URLs it covers", () => {
    const tabs = docsTabs(tree);
    expect(tabs.map((tab) => tab.title)).toEqual(TABS);
    expect(tabs.map((tab) => tab.url)).toEqual([
      "/docs/help",
      "/docs/dynamic-qr-codes",
      "/docs/developers",
    ]);
    const guides = tabs.find((tab) => tab.title === "Guides");
    expect(guides?.urls?.has("/docs/smart-routing")).toBe(true);
    expect(guides?.urls?.has("/docs/help")).toBe(false);
  });

  it("drops a hidden help article without dropping its tab", () => {
    const hidden = "/docs/help/domains/custom-domains";
    const filtered = filterPageTree(tree, (url) => url !== hidden);
    const help = docsTabs(filtered).find((tab) => tab.title === "Help");
    expect(help?.urls?.has(hidden)).toBe(false);
    expect(help?.urls?.has("/docs/help")).toBe(true);
  });
});

describe("docs content files", () => {
  // The docs are English only. A file named <page>.<language>.mdx or
  // meta.<language>.json would be read as one more English page or ignored,
  // so none may come back.
  it("holds no translated copies", () => {
    const translated = walk(CONTENT)
      .map((file) => relative(CONTENT, file))
      .filter((file) =>
        /\.(?:es|pt-BR|fr|de|it|ja|ko|zh-Hans|id|hi)\.(?:mdx|json)$/.test(file),
      );
    expect(translated).toEqual([]);
  });
});
