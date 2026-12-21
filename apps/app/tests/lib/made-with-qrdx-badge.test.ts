// The "Made with QRdx" badge on Free hosted pages leads to qrdx.dev, tagged
// so its visits count as the badge's (lib/landing/demo-paths.ts).
import { describe, expect, it } from "vitest";
import { SITE_REFS } from "@/lib/analytics/handoff-tags";
import { madeWithQrdxPath } from "@/lib/landing/demo-paths";
import { PAGE_TYPE_IDS } from "@/lib/landing/page-type-ids";

describe("madeWithQrdxPath", () => {
  it("opens QRdx's home with the hosted-page ref", () => {
    expect(madeWithQrdxPath("menu")).toBe("/?ref=hosted-page");
    expect(madeWithQrdxPath("real-estate")).toBe("/?ref=hosted-page");
  });

  it("uses the same address for every hosted page type", () => {
    for (const type of PAGE_TYPE_IDS) {
      expect(madeWithQrdxPath(type)).toBe("/?ref=hosted-page");
    }
  });

  it("opens the home page for a type it doesn't know", () => {
    expect(madeWithQrdxPath("not-a-type")).toBe("/?ref=hosted-page");
    expect(madeWithQrdxPath("menu#x")).toBe("/?ref=hosted-page");
  });

  it("keeps a ref tag QRdx counts as its own", () => {
    const ref = new URL(
      madeWithQrdxPath("menu"),
      "https://qrdx.dev",
    ).searchParams.get("ref");
    expect(SITE_REFS).toContain(ref);
    expect(new URL(madeWithQrdxPath("menu"), "https://qrdx.dev").href).toBe(
      "https://qrdx.dev/?ref=hosted-page",
    );
  });
});
