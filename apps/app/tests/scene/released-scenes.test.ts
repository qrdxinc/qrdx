// The scenes this release puts on the page (components/scene/catalog.ts
// RELEASED_SCENES: the castle, pizza, Diwali, the cake and chai). Every other scene stays in
// code and in its own tests, but nothing reaches it: not the sitemap, not
// the copy the browser gets, not the navbar's picture, and no page names
// one. The link rules (tests/scene/scene-link.test.ts) and the embed
// (tests/scene/scene-embed.test.tsx) hold the fallback to the default scene.
import { readFileSync } from "node:fs";
import path from "node:path";
import { pickMessages } from "@repo/i18n/messages";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_HERO,
  HERO_IDS,
  isReleasedScene,
  RELEASED_SCENES,
} from "@/components/scene/catalog";
import {
  SCENES_EMBED_MESSAGES,
  SCENES_PAGE_MESSAGES,
} from "@/components/scene/page-messages";
import en from "@/messages/en.json";

vi.mock("@/lib/site-zone-on", () => ({ siteServes: () => false }));
vi.mock("@/lib/docs-zone-manifest", () => ({
  docsZoneManifest: async () => null,
}));
vi.mock("@/lib/content-source", () => {
  const empty = { getPages: () => [], pageTree: { children: [] } };
  return { legalSource: empty };
});

const app = path.resolve(import.meta.dirname, "../..");
const read = (file: string) => readFileSync(path.join(app, file), "utf8");

const HIDDEN = HERO_IDS.filter((id) => !isReleasedScene(id));
const names = en.qrScenes.scenes as unknown as Record<
  string,
  { name: string; line: string }
>;

describe("the released scenes", () => {
  it("are the castle and those ready of pizza, Diwali, the cake and chai, and the default is the castle", () => {
    // The release may go out with the castle and Diwali only: one edit to
    // RELEASED_SCENES, and these tests take whatever it holds
    expect(RELEASED_SCENES[0]).toBe("castle");
    for (const id of RELEASED_SCENES) {
      expect(
        [
          "castle",
          "pizza",
          "diwali",
          "cake",
          "lighthouse",
          "flowers",
          "village",
          "chai",
          "bengaluru",
          "rocket",
        ],
        id,
      ).toContain(id);
    }
    expect(DEFAULT_HERO).toBe("castle");
    expect(HIDDEN.length).toBeGreaterThan(0);
    // Every scene, hidden or not, keeps its English copy in code
    for (const id of HERO_IDS) expect(names[id]?.name, id).toBeTruthy();
  });

  it("are the only scenes' copy the page and the embed send the browser", () => {
    for (const list of [SCENES_PAGE_MESSAGES, SCENES_EMBED_MESSAGES]) {
      const sent = pickMessages(en, list) as {
        qrScenes: { scenes: Record<string, unknown> };
      };
      expect(Object.keys(sent.qrScenes.scenes)).toEqual([...RELEASED_SCENES]);
      // Not the whole namespace, which names every scene
      expect(list).not.toContain("qrScenes.scenes");
    }
    for (const [file, list] of [
      ["app/[lang]/(stage)/sekai/page.tsx", "SCENES_PAGE_MESSAGES"],
      ["app/[lang]/(stage)/sekai/embed/page.tsx", "SCENES_EMBED_MESSAGES"],
    ] as const) {
      const source = read(file);
      expect(source, file).toContain(`namespaces={${list}}`);
      expect(source, file).not.toContain('"qrScenes.scenes"');
    }
  });

  it("are the only scenes whose colour and frame names the page sends, with every other editor word", () => {
    const sent = pickMessages(en, SCENES_PAGE_MESSAGES) as {
      qrScenes: { editor: Record<string, unknown> };
    };
    const editor = en.qrScenes.editor as unknown as Record<
      string,
      Record<string, unknown>
    >;
    expect(Object.keys(sent.qrScenes.editor).sort()).toEqual(
      Object.keys(editor).sort(),
    );
    for (const part of ["colours", "frames"]) {
      expect(
        Object.keys(sent.qrScenes.editor[part] as Record<string, unknown>),
        part,
      ).toEqual(RELEASED_SCENES.filter((id) => id in (editor[part] ?? {})));
    }
    // No hidden scene's id or name anywhere in what the page sends
    const json = JSON.stringify(pickMessages(en, SCENES_PAGE_MESSAGES));
    for (const id of HIDDEN) {
      expect(json, id).not.toContain(`"${id}":`);
      expect(json, id).not.toContain(names[id]?.name ?? id);
    }
  });

  it("are the only scenes in the sitemap: one page, no scene in its address", async () => {
    const { default: sitemap } = await import("@/app/sitemap");
    const urls = (await sitemap()).map((entry) => new URL(entry.url));
    const scenes = urls.filter(
      (url) => url.pathname.includes("scene") || url.pathname.includes("sekai"),
    );
    expect(scenes.length).toBeGreaterThan(0);
    for (const url of scenes) {
      // QR Sekai's one page (/sekai), never its embed or an old address;
      // and the community's QR Sekai tab (/community/sekai), whose items
      // stay out of the sitemap (lib/community/sitemap.ts)
      expect(url.pathname, url.href).toMatch(
        /^((\/[a-z]{2}(-[A-Za-z]+)?)?\/sekai|\/community\/sekai)$/,
      );
      expect(url.search, url.href).toBe("");
    }
  });

  it("are all covered by the island rule test (tests/scene/island.test.ts takes every scene with an island)", async () => {
    const { SCENES } = await import("@/components/scene/scenes");
    for (const id of RELEASED_SCENES)
      expect(SCENES[id].island, id).toBeTruthy();
  });

  it("give the navbar its picture", () => {
    const still = /\/images\/qr-scenes\/([a-z-]+)-example\.webp/.exec(
      read("components/header-product-panel.tsx"),
    );
    expect(still?.[1]).toBe("castle");
    expect(isReleasedScene(still?.[1])).toBe(true);
  });
});

describe("the page's own words", () => {
  it("name no hidden scene and count none", () => {
    const copy = [
      en.qrScenes.metaTitle,
      en.qrScenes.metaDescription,
      en.qrScenes.title,
      en.nav.items.qrScenes.description,
      en.nav.items.qrScenes.short,
      en.playground.tryScenes,
      ...Object.values(en.ogImages.qrScenes),
      ...Object.values(en.qrScenes.share),
    ].join("\n");
    for (const id of HIDDEN) {
      const name = names[id]?.name ?? id;
      expect(copy, `${id} (${name})`).not.toMatch(
        new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i"),
      );
    }
    // No number of scenes is promised in words
    expect(copy).not.toMatch(/\b\d+\s+(3D\s+)?scenes\b/i);
  });
});
