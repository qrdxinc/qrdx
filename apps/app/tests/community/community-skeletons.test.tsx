// @vitest-environment jsdom
// What a community view shows while it loads (components/community/
// community-skeletons.tsx): the view itself, drawn from samples into a
// skeleton (components/clean/skeleton.tsx), so it has the view's frame,
// rows and cards and nothing moves when the view arrives. The sample is
// hidden from screen readers and inert, links nowhere, and the region is
// busy and says "Loading".
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  BROWSE_ASIDE,
  BROWSE_MAIN,
  BROWSE_ROOT,
  BROWSE_TOOLBAR,
  GALLERY_FRAME,
} from "@/components/community/browse-geometry";
import { GALLERY_GRID } from "@/components/community/browse-sidebar";
import {
  CARD_ART,
  CARD_FRAME,
  MAKER_CARD,
  RAIL,
  RAIL_CARD,
  RAIL_MAKER,
  RAIL_RANKED,
} from "@/components/community/card-layout";
import {
  GallerySkeleton,
  OverviewSkeleton,
  SampleRow,
  ViewSkeleton,
} from "@/components/community/community-skeletons";
import en from "@/messages/en.json";

/** The server's markup for `node`, in a detached element to query. */
const render = (node: ReactNode) => {
  const element = document.createElement("div");
  element.innerHTML = renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en}>
      {node}
    </NextIntlClientProvider>,
  );
  return element;
};

const all = (root: Element, selector: string) => [
  ...root.querySelectorAll(selector),
];

/** Elements carrying exactly this class string. */
const withClass = (root: Element, classes: string) =>
  all(root, `[class="${classes}"]`);

/** The busy region's words for screen readers (outside the hidden sample). */
const spoken = (root: Element) =>
  all(root, '[aria-busy="true"] span')
    .filter((span) => !span.closest('[aria-hidden="true"]'))
    .map((span) => span.textContent);

/** The sample the skeleton is measured from: hidden and inert. */
const sampleOf = (root: Element) => {
  const sample = root.querySelector('[aria-busy="true"] [aria-hidden="true"]');
  expect(sample?.hasAttribute("inert")).toBe(true);
  return sample as Element;
};

describe("a gallery's skeleton", () => {
  it("is the gallery's frame: sidebar, toolbar, grid", () => {
    const root = render(<GallerySkeleton view="frames" />);
    const region = root.querySelector('[aria-busy="true"]');
    expect(region?.className).toBe(GALLERY_FRAME);
    const sample = sampleOf(root);
    for (const classes of [
      BROWSE_ROOT,
      BROWSE_ASIDE,
      BROWSE_MAIN,
      BROWSE_TOOLBAR,
      GALLERY_GRID,
    ]) {
      expect(withClass(sample, classes)).toHaveLength(1);
    }
  });

  it("holds six cards drawn from the gallery's own card classes", () => {
    const sample = sampleOf(render(<GallerySkeleton view="frames" />));
    expect(withClass(sample, CARD_FRAME)).toHaveLength(6);
    expect(withClass(sample, CARD_ART)).toHaveLength(6);
    // Each with its caption: the name, the likes and bookmarks, the creator.
    expect(all(sample, ".qx-cm-text")).toHaveLength(6);
    for (const card of withClass(sample, CARD_FRAME)) {
      expect(card.querySelector(".qx-cm-text span")?.textContent).not.toBe("");
      expect(card.querySelectorAll(".qx-cm-text svg").length).toBeGreaterThan(
        1,
      );
    }
  });

  it("holds the same cards in every gallery", () => {
    const grid = (view: "frames" | "themes" | "kits") =>
      withClass(
        sampleOf(render(<GallerySkeleton view={view} />)),
        GALLERY_GRID,
      )[0]?.outerHTML;
    expect(grid("themes")).toBe(grid("frames"));
    expect(grid("kits")).toBe(grid("frames"));
  });

  it("is busy, says Loading, and its sample links nowhere", () => {
    for (const view of ["frames", "themes", "all"] as const) {
      const root = render(<GallerySkeleton view={view} />);
      expect(spoken(root)).toEqual([en.community.more.loading]);
      expect(all(sampleOf(root), "a")).toHaveLength(0);
    }
  });

  it("draws All with its heading and its cards in a list", () => {
    const sample = sampleOf(render(<GallerySkeleton view="all" />));
    expect(sample.querySelector("h2")?.textContent).toBe(
      "Most bookmarked of all time",
    );
    const list = withClass(sample, GALLERY_GRID)[0];
    expect(list?.tagName).toBe("OL");
    expect(list?.querySelectorAll(":scope > li")).toHaveLength(6);
  });
});

describe("the overview's skeleton", () => {
  it("is the overview's first rows, ranked rows first, on the rows' rails", () => {
    const root = render(<OverviewSkeleton />);
    expect(spoken(root)).toEqual([en.community.more.loading]);
    const sample = sampleOf(root);
    // Each row is the page's own row (RowSection), a row of the clean frame.
    expect(all(sample, "section.hc-row h2").map((h) => h.textContent)).toEqual([
      "Top today",
      "Trending this week",
      "Staff picks",
    ]);
    expect(withClass(sample, RAIL)).toHaveLength(3);
    expect(
      all(sample, "li").filter((li) => li.className.startsWith(RAIL_RANKED)),
    ).toHaveLength(12);
    expect(withClass(sample, RAIL_CARD)).toHaveLength(6);
  });

  it("is what ViewSkeleton draws for the overview, and a gallery's for the rest", () => {
    expect(render(<ViewSkeleton view="home" />).innerHTML).toBe(
      render(<OverviewSkeleton />).innerHTML,
    );
    expect(render(<ViewSkeleton view="kits" />).innerHTML).toBe(
      render(<GallerySkeleton view="kits" />).innerHTML,
    );
  });
});

describe("a row's sample", () => {
  it("lays its cards out on the row's rail", () => {
    const root = render(<SampleRow count={4} kind="cards" />);
    expect(withClass(root, RAIL)).toHaveLength(1);
    expect(withClass(root, RAIL_CARD)).toHaveLength(4);
  });

  it("draws makers as the makers' row does", () => {
    const root = render(<SampleRow count={5} kind="makers" />);
    expect(withClass(root, RAIL_MAKER)).toHaveLength(5);
    expect(withClass(root, MAKER_CARD)).toHaveLength(5);
  });
});
