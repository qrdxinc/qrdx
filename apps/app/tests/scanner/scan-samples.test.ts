// /scan's "What it reads" cells each show a real code of their kind
// (app/[lang]/(home)/scan/samples.ts): the scanner's own parser must read
// each sample as that kind.
import { describe, expect, it } from "vitest";
import { READ_SAMPLES } from "@/app/[lang]/(home)/scan/samples";
import { parseScan } from "@/components/scanner/parse";

const EXPECTED: Record<keyof typeof READ_SAMPLES, string[]> = {
  links: ["url"],
  wifi: ["wifi"],
  contacts: ["contact"],
  events: ["event"],
  locations: ["geo"],
  phone: ["phone"],
  payments: ["payment"],
  products: ["gs1", "url"],
  text: ["text"],
};

describe("/scan's sample codes", () => {
  it.each(Object.entries(READ_SAMPLES))(
    "%s reads as its kind",
    (key, value) => {
      expect(value).not.toBe("");
      const parsed = parseScan(value);
      expect(EXPECTED[key as keyof typeof READ_SAMPLES]).toContain(parsed.kind);
      if (key === "products" && parsed.kind === "url") {
        expect(parsed.gs1).toBeTruthy();
      }
    },
  );
});
