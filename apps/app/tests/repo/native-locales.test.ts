// The native scanner app (apps/native) builds its catalogs from a copy of
// the language list (scripts/messages.mjs runs on its own, without
// @repo/i18n). A language missing there has no catalog in the app, and the
// app fails to start on a device that asks for it, so the copy must match.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LOCALES } from "@repo/i18n/config";
import { describe, expect, it } from "vitest";

const SCRIPT = join(
  import.meta.dirname,
  "../../../native/scripts/messages.mjs",
);

describe("the native app's language list", () => {
  it("matches @repo/i18n's", () => {
    const source = readFileSync(SCRIPT, "utf8");
    const list = /export const LOCALES = \[([^\]]*)\]/.exec(source)?.[1];
    expect(list, "LOCALES in apps/native/scripts/messages.mjs").toBeDefined();
    const copied = [...(list ?? "").matchAll(/"([^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(copied).toEqual([...LOCALES]);
  });
});
