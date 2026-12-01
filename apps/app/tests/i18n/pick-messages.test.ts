// pickMessages builds the catalog slice client components get from dotted
// paths. A segment like __proto__ must never reach Object.prototype.
import { pickMessages } from "@repo/i18n/messages";
import { afterEach, describe, expect, it } from "vitest";

const catalog = {
  editor: { scanScore: "Scan score", title: "Editor" },
  nav: { home: "Home" },
};

describe("pickMessages", () => {
  afterEach(() => {
    // Clean up in case a regression did pollute the prototype.
    delete (Object.prototype as Record<string, unknown>).polluted;
  });

  it("keeps only the paths asked for", () => {
    expect(pickMessages(catalog, ["editor.scanScore", "nav"])).toEqual({
      editor: { scanScore: "Scan score" },
      nav: { home: "Home" },
    });
  });

  it("skips a path that isn't in the catalog", () => {
    expect(pickMessages(catalog, ["editor.missing", "nope.deep"])).toEqual({});
  });

  it("skips __proto__, constructor and prototype segments without touching Object.prototype", () => {
    const hostile = {
      ...catalog,
      ["__proto__" as string]: { polluted: "yes" },
    } as Record<string, unknown>;
    const out = pickMessages(hostile, [
      "__proto__.polluted",
      "constructor.prototype.polluted",
      "editor.__proto__",
      "nav.home",
    ]);
    expect(out).toEqual({ nav: { home: "Home" } });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(out)).toBe(Object.prototype);
  });
});
