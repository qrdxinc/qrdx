// The hero's one texture (components/sections/home/hero-resolve.tsx): the
// fact it writes in its corner is true of the set it plays, the set is the
// one the manifest lists for the home page, and the server renders the
// still frame in a box of the set's size so nothing shifts.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  HERO_CODE_SIZE,
  HeroResolve,
} from "@/components/sections/home/hero-resolve";
import { ASCII_SETS } from "@/generated/ascii";

const set = (name: string) => {
  const info = ASCII_SETS.find((s) => s.name === name);
  if (!info) throw new Error(`no set ${name}`);
  return info;
};

describe("the hero resolve", () => {
  it("writes the size of the real code the set resolves", () => {
    const wide = set("hero-resolve");
    const narrow = set("hero-resolve-narrow");
    expect(wide.codes[0]?.size).toBe(HERO_CODE_SIZE);
    expect(narrow.codes[0]?.size).toBe(HERO_CODE_SIZE);
    expect(wide.pages).toContain("home");
  });

  it("renders the still frames on the server at the sets' sizes", () => {
    const html = renderToStaticMarkup(<HeroResolve />);
    const wide = set("hero-resolve");
    const narrow = set("hero-resolve-narrow");
    expect(html).toContain(`width:${wide.cols * wide.cellW}px`);
    expect(html).toContain(`width:${narrow.cols * narrow.cellW}px`);
    expect(html).toContain(`[ ${HERO_CODE_SIZE}×${HERO_CODE_SIZE} ]`);
    expect(html.split("<pre").length - 1).toBe(2);
  });
});
