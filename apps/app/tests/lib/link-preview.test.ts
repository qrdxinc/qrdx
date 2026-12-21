// Link previews (lib/link-preview): which user agents get the owner's card,
// the fields' rules, and the page the bots read.
import { isbot } from "isbot";
import { describe, expect, it } from "vitest";
import { isLinkPreviewBot } from "@/lib/link-preview/bots";
import { linkPreviewHtml, linkPreviewPage } from "@/lib/link-preview/page";
import {
  LINK_PREVIEW_DESCRIPTION_MAX,
  LINK_PREVIEW_TITLE_MAX,
  linkPreviewSchema,
  normalizeLinkPreview,
  parseLinkPreview,
} from "@/lib/link-preview/shared";

// What each app sends when it builds a preview.
const PREVIEW_BOTS = {
  slack: "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
  slackImages: "Slack-ImgProxy (+https://api.slack.com/robots)",
  whatsappAndroid: "WhatsApp/2.23.20.0 A",
  whatsappIos: "WhatsApp/2.2343.4 i",
  x: "Twitterbot/1.0",
  facebook:
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
  appleMessages:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0",
  linkedin:
    "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)",
  telegram: "TelegramBot (like TwitterBot)",
  discord: "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
  applebot:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)",
  pinterest: "Pinterest/0.2 (+https://www.pinterest.com/bot.html)",
  pinterestbot:
    "Mozilla/5.0 (compatible; Pinterestbot/1.0; +https://www.pinterest.com/bot.html)",
};

// People, in browsers and in the apps' own browsers, and search engines.
const NOT_PREVIEW_BOTS = {
  iphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  android:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  facebookInApp:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21A329 [FBAN/FBIOS;FBAV/430.0.0.37.120;]",
  googlebot:
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  googleImages: "Googlebot-Image/1.0",
  empty: "",
};

describe("isLinkPreviewBot", () => {
  it.each(Object.entries(PREVIEW_BOTS))("knows %s", (_name, ua) => {
    expect(isLinkPreviewBot(ua)).toBe(true);
  });

  it.each(Object.entries(NOT_PREVIEW_BOTS))("leaves %s alone", (_name, ua) => {
    expect(isLinkPreviewBot(ua)).toBe(false);
  });

  it("is false without a user agent", () => {
    expect(isLinkPreviewBot(null)).toBe(false);
    expect(isLinkPreviewBot(undefined)).toBe(false);
  });

  // recordScan skips whatever isbot calls a bot: no preview fetch is a scan.
  it.each(Object.entries(PREVIEW_BOTS))(
    "%s is a bot to the scan filter too",
    (_name, ua) => {
      expect(isbot(ua)).toBe(true);
    },
  );
});

describe("linkPreviewSchema", () => {
  it("trims, folds line breaks and clears empty fields", () => {
    expect(
      normalizeLinkPreview({
        title: "  Spring menu \n at the cafe ",
        description: "",
        image: null,
      }),
    ).toEqual({
      title: "Spring menu at the cafe",
      description: null,
      image: null,
    });
  });

  it("stores an empty preview as nothing", () => {
    expect(
      normalizeLinkPreview({ title: " ", description: "", image: "" }),
    ).toBe(null);
    expect(normalizeLinkPreview(null)).toBe(null);
  });

  it("caps the title and description at what the apps show", () => {
    const title = "a".repeat(LINK_PREVIEW_TITLE_MAX);
    const description = "b".repeat(LINK_PREVIEW_DESCRIPTION_MAX);
    expect(linkPreviewSchema.safeParse({ title, description }).success).toBe(
      true,
    );
    expect(
      linkPreviewSchema.safeParse({ title: `${title}a` }).error?.issues[0]
        ?.message,
    ).toBe(
      `The preview title can be up to ${LINK_PREVIEW_TITLE_MAX} characters`,
    );
    expect(
      linkPreviewSchema.safeParse({ description: `${description}b` }).success,
    ).toBe(false);
  });

  it("takes only https image links", () => {
    for (const image of [
      "http://cafe.example/card.png",
      "javascript:alert(1)",
      "data:image/png;base64,AAAA",
      "/api/files/abc",
      "https://user:pass@cafe.example/card.png",
    ]) {
      expect(linkPreviewSchema.safeParse({ image }).success, image).toBe(false);
    }
    expect(
      linkPreviewSchema.safeParse({ image: "https://cafe.example/card.png" })
        .success,
    ).toBe(true);
  });

  it("refuses fields it doesn't know", () => {
    expect(
      linkPreviewSchema.safeParse({ url: "https://x.example" }).success,
    ).toBe(false);
  });

  it("reads a broken stored value as no preview", () => {
    expect(parseLinkPreview({ title: 5 })).toBe(null);
    expect(parseLinkPreview("Spring menu")).toBe(null);
    expect(parseLinkPreview({})).toBe(null);
    expect(parseLinkPreview({ title: "Spring menu" })).toEqual({
      title: "Spring menu",
      description: null,
      image: null,
    });
  });
});

describe("the bots' page", () => {
  const preview = {
    title: `Tom's "spring" menu <b>`,
    description: "Seasonal dishes & drinks",
    image: "https://cafe.example/card.png?w=1200&h=630",
  };

  it("carries the card as Open Graph and X tags, escaped", () => {
    const html = linkPreviewHtml({
      preview,
      url: "https://qrdx.dev/q/Menu123",
      siteName: "cafe.example",
    });
    expect(html).toContain(
      `<meta property="og:title" content="Tom&#39;s &quot;spring&quot; menu &lt;b&gt;">`,
    );
    expect(html).toContain(
      `<meta name="twitter:title" content="Tom&#39;s &quot;spring&quot; menu &lt;b&gt;">`,
    );
    expect(html).toContain(
      `<meta property="og:description" content="Seasonal dishes &amp; drinks">`,
    );
    expect(html).toContain(
      `<meta property="og:image" content="https://cafe.example/card.png?w=1200&amp;h=630">`,
    );
    expect(html).toContain(
      `<meta name="twitter:card" content="summary_large_image">`,
    );
    expect(html).toContain(
      `<meta property="og:url" content="https://qrdx.dev/q/Menu123">`,
    );
    expect(html).toContain(
      `<meta property="og:site_name" content="cafe.example">`,
    );
    expect(html).toContain(`<meta name="robots" content="noindex">`);
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<b>");
  });

  it("leaves out what the owner left empty", () => {
    const html = linkPreviewHtml({
      preview: { title: "Spring menu", description: null, image: null },
      url: "https://qrdx.dev/q/Menu123",
      siteName: "qrdx.dev",
    });
    expect(html).not.toContain("og:description");
    expect(html).not.toContain("og:image");
    expect(html).toContain(`<meta name="twitter:card" content="summary">`);
  });

  it("is never indexed or kept by a shared cache", () => {
    const response = linkPreviewPage({
      preview,
      url: "https://qrdx.dev/q/Menu123",
      siteName: "cafe.example",
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/html; charset=utf-8",
    );
    expect(response.headers.get("cache-control")).toBe("private, max-age=300");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(response.headers.get("vary")).toBe("User-Agent");
  });
});
