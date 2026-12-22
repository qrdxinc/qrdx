// The local prices the Markdown copies quote after the dollar price
// (lib/pricing.ts). The pricing page, its FAQ and /pricing.md are the
// marketing site's now; it reads localPricesNote from here.
import { describe, expect, it } from "vitest";
import { localPricesNote } from "@/lib/pricing";

describe("prices for agents", () => {
  it("adds euro prices to the Markdown copies once they're on", () => {
    expect(localPricesNote("pro", false)).toBe("in India ₹299 or ₹2,149");
    expect(localPricesNote("business", true)).toBe(
      "in India ₹849 or ₹6,149; in the EU and EEA €22 or €169",
    );
  });
});
