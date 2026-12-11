// The screens QRdx shows someone who scanned a code share one clean look
// (lib/redirect/scan-page.ts): the kit's light colours, QRdx's own copies of
// the faces from the main host, the logo only on QRdx's own pages (the
// owner's ended and password pages stay neutral: Never-Hostage Guarantee).
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { statusPage } from "@/app/q/[slug]/status-page";
import { baseUrl } from "@/lib/metadata";
import { endedPage } from "@/lib/redirect/pages";
import { SCAN_PAGE_TOKENS, scanPageFonts } from "@/lib/redirect/scan-page";
import { locationStepPage } from "@/lib/scan-location/step-page";

const cleanCss = readFileSync(
  resolve(__dirname, "../../../../packages/design-system/styles/clean.css"),
  "utf8",
);

/** The kit's first token block: the light values under .qx-clean. */
function cleanLightTokens(): Record<string, string> {
  const block = cleanCss.slice(
    cleanCss.indexOf(".qx-clean,\n:root:has(.qx-clean) {"),
    cleanCss.indexOf("--hc-fw"),
  );
  return Object.fromEntries(
    [...block.matchAll(/--hc-([a-z0-9-]+):\s*(#[0-9a-f]{3,6});/gi)].map(
      ([, name, value]) => [name, value.toLowerCase()],
    ),
  );
}

describe("the scanner screens' look", () => {
  it("uses the clean kit's light colours", () => {
    const kit = cleanLightTokens();
    const names: Record<keyof typeof SCAN_PAGE_TOKENS, string> = {
      bg: "bg",
      bg2: "bg2",
      ink: "ink",
      ink2: "ink2",
      mute: "mute",
      line: "line",
      line2: "line2",
      node: "node",
      blue: "blue",
      "blue-h": "blue-h",
      bad: "bad",
    };
    for (const [ours, theirs] of Object.entries(names)) {
      expect(kit[theirs], theirs).toBeDefined();
      expect(SCAN_PAGE_TOKENS[ours as keyof typeof SCAN_PAGE_TOKENS]).toBe(
        kit[theirs],
      );
    }
  });

  it("loads every face from public/fonts, never a font service", () => {
    const css = scanPageFonts("https://qrdx.dev");
    const files = [
      ...css.matchAll(/url\(https:\/\/qrdx\.dev\/fonts\/([^)]+)\)/g),
    ];
    expect(files.length).toBe(6);
    for (const [, file] of files) {
      expect(
        existsSync(resolve(__dirname, "../../public/fonts", file)),
        file,
      ).toBe(true);
    }
    expect(css).not.toMatch(/googleapis|gstatic/);
  });

  it("shows QRdx's logo on QRdx's own status pages only", async () => {
    const status = await statusPage("not-found").text();
    expect(status).toContain('class="qs-brand"');
    expect(status).toContain("/logo-mark.svg");
    for (const page of [
      endedPage("paused", "abc"),
      locationStepPage({
        token: "t",
        next: "https://example.com",
        slug: "abc",
      }),
    ]) {
      const html = await page.text();
      expect(html).toContain('<body class="qs">');
      expect(html).not.toContain('class="qs-brand"');
      expect(html).not.toContain("logo-mark");
    }
  });

  it("lets each page load the faces from the main host", () => {
    const origin = baseUrl.origin;
    for (const response of [
      statusPage("inactive"),
      endedPage("expired"),
      locationStepPage({ token: "t", next: "https://example.com", slug: "a" }),
    ]) {
      const csp = response.headers.get("Content-Security-Policy") ?? "";
      expect(csp).toContain(`font-src ${origin}`);
      expect(csp).toContain("default-src 'none'");
    }
  });
});
