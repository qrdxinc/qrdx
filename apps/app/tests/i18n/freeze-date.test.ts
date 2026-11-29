// The effective date of the freeze (lib/freeze/rule.ts) reaches copy from
// the one constant: the guarantee page passes it as a date, MDX reads
// {facts.freezeFromDate}, and the marketing strings take {freezeFromDate}.
// No English string may write the date by hand.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FREEZE_EFFECTIVE_DATE_LABEL } from "@/lib/freeze/rule";

const en = JSON.parse(
  readFileSync(join(__dirname, "../../messages/en.json"), "utf8"),
) as Record<string, unknown>;

function strings(node: unknown, path = ""): [string, string][] {
  if (typeof node === "string") return [[path, node]];
  if (!node || typeof node !== "object") return [];
  return Object.entries(node).flatMap(([key, value]) =>
    strings(value, path ? `${path}.${key}` : key),
  );
}

describe("the freeze's effective date in copy", () => {
  it("is never written by hand in en.json", () => {
    const literal = strings(en).filter(([, text]) =>
      text.includes(FREEZE_EFFECTIVE_DATE_LABEL),
    );
    expect(literal.map(([key]) => key)).toEqual([]);
  });

  it("reaches the marketing strings as {freezeFromDate}", () => {
    const byKey = new Map(strings(en));
    for (const key of [
      "home.faq.items.guarantee.answer",
      "pricing.guarantee.promises.limits.body",
      "pricing.faq.items.cancel.answer",
      "seoTopics.industries.faq.cancelAnswer",
      "dynamicQrCode.guaranteeBody",
    ]) {
      expect(byKey.get(key), key).toContain("{freezeFromDate}");
    }
  });
});
