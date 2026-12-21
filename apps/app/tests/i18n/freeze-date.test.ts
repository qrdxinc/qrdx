// The effective date of the freeze (lib/freeze/rule.ts) reaches copy from
// the one constant: MDX reads {facts.freezeFromDate}. The offer's strings no
// longer name it: the date has passed, so "from 15 December 2026" under a
// button read as a mistake. No English string may write the date by hand.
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

  it("is left out of the offer's strings now that it has passed", () => {
    const byKey = new Map(strings(en));
    for (const key of [
      "nav.proPreview.whenItEnds",
      "app.dashboard.settings.usage.page.proPreview.whenItEnds",
    ]) {
      expect(byKey.get(key), key).not.toContain("{freezeFromDate}");
    }
  });
});
