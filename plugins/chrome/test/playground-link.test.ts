// The "Open in QRdx" link (src/playground-link.ts): the ref tag for each
// browser and the address after the #. The app's tests hold the link to the
// playground's reader (apps/app/tests/plugins/playground-links.test.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BROWSER_REFS,
  type BrowserSignals,
  browserRef,
  playgroundLink,
  webAddress,
} from "../src/playground-link.ts";

const brands = (...names: string[]) =>
  names.map((brand) => ({ brand, version: "159" }));

// What each browser's extension pages reported on 12 Dec 2026 (macOS,
// headless runs of the unpacked build: navigator.userAgent,
// userAgentData.brands, "brave" in navigator, location.protocol).
const SEEN: [string, BrowserSignals, string][] = [
  [
    "Chrome 158",
    {
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.0.0 Safari/537.36",
      brands: brands("Chromium", "Not.A/Brand", "Google Chrome"),
      brave: false,
      protocol: "chrome-extension:",
    },
    "chrome-extension",
  ],
  [
    "Edge 159",
    {
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0",
      brands: brands("Microsoft Edge", "Not/A)Brand", "Chromium"),
      brave: false,
      protocol: "chrome-extension:",
    },
    "edge-extension",
  ],
  [
    "Brave 1.101 (Chromium 159), which sends Chrome's user agent",
    {
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36",
      brands: brands("Brave", "Not/A)Brand", "Chromium"),
      brave: true,
      protocol: "chrome-extension:",
    },
    "brave-extension",
  ],
  [
    "Opera 142",
    {
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36 OPR/142.0.0.0",
      brands: brands("Opera", "Not/A)Brand", "Chromium"),
      brave: false,
      protocol: "chrome-extension:",
    },
    "opera-extension",
  ],
  [
    "Firefox 162",
    {
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:162.0) Gecko/20100101 Firefox/162.0",
      brave: false,
      protocol: "moz-extension:",
    },
    "firefox-extension",
  ],
];

test("names the browser each extension page ran in", () => {
  for (const [name, signals, ref] of SEEN) {
    assert.equal(browserRef(signals), ref, name);
  }
});

test("Brave is Brave by navigator.brave alone", () => {
  const ua =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36";
  assert.equal(browserRef({ userAgent: ua, brave: true }), "brave-extension");
  assert.equal(browserRef({ userAgent: ua }), "chrome-extension");
});

test("Edge and Opera are known by their user agent without brands", () => {
  const chrome =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36";
  assert.equal(
    browserRef({ userAgent: `${chrome} Edg/159.0.0.0` }),
    "edge-extension"
  );
  assert.equal(
    browserRef({ userAgent: `${chrome} OPR/142.0.0.0` }),
    "opera-extension"
  );
});

test("the extension page's scheme wins over the user agent", () => {
  const chrome =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36";
  assert.equal(
    browserRef({ userAgent: chrome, protocol: "moz-extension:" }),
    "firefox-extension"
  );
  assert.equal(
    browserRef({ userAgent: chrome, protocol: "safari-web-extension:" }),
    "safari-extension"
  );
});

test("Safari by its user agent; Chrome and Firefox on iOS are not Safari", () => {
  // Safari's user-agent format (macOS Safari 26).
  const safari =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
  assert.equal(browserRef({ userAgent: safari }), "safari-extension");
  const criOS =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/159.0.0.0 Mobile/15E148 Safari/604.1";
  assert.equal(browserRef({ userAgent: criOS }), "chrome-extension");
});

test("anything else is chrome-extension", () => {
  assert.equal(browserRef({ userAgent: "" }), "chrome-extension");
  // Vivaldi and Arc send Chrome's user agent and brands.
  assert.equal(
    browserRef({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
      brands: brands("Chromium", "Google Chrome"),
    }),
    "chrome-extension"
  );
});

test("every tag is a ref the playground accepts", () => {
  assert.equal(new Set(BROWSER_REFS).size, BROWSER_REFS.length);
  for (const ref of BROWSER_REFS) {
    assert.match(ref, /^[a-z0-9][a-z0-9_-]{0,31}$/);
  }
});

test("the link carries the tag, and a web address after the #", () => {
  assert.equal(
    playgroundLink("https://example.com/menu?table=4", "firefox-extension"),
    "https://qrdx.dev/playground?ref=firefox-extension#url=https%3A%2F%2Fexample.com%2Fmenu%3Ftable%3D4"
  );
  assert.equal(
    playgroundLink("Meet at 6pm", "edge-extension"),
    "https://qrdx.dev/playground?ref=edge-extension"
  );
});

test("only http(s) addresses without credentials go in the link", () => {
  assert.equal(webAddress("  https://example.com  "), "https://example.com/");
  assert.equal(webAddress("https://user:secret@example.com"), null);
  assert.equal(webAddress("javascript:alert(1)"), null);
  assert.equal(webAddress(`https://example.com/${"a".repeat(2100)}`), null);
});
