// The playground's panes (shown as three steps, components/playground/
// steps.ts): every Design section lives in exactly one design pane, links
// still land where they did, and the panes map back to the ?tab= values
// the playground has always used.

import { describe, expect, it } from "vitest";
import {
  PANE_SECTIONS,
  PANES,
  paneOfSection,
  paneOfTab,
  tabOfPane,
} from "@/components/playground/panes";
import {
  DESIGN_GROUPS,
  groupOfPane,
  STEPS,
  stepOfPane,
} from "@/components/playground/steps";
import { CONTROL_TABS, DESIGN_SECTIONS } from "@/lib/playground-links";

const DESIGN_PANES = Object.keys(
  PANE_SECTIONS,
) as (keyof typeof PANE_SECTIONS)[];

describe("the playground's panes", () => {
  it("put every Design section in exactly one pane", () => {
    const placed = DESIGN_PANES.flatMap((pane) => PANE_SECTIONS[pane]);
    expect([...placed].sort()).toEqual([...DESIGN_SECTIONS].sort());
    expect(new Set(placed).size).toBe(placed.length);
  });

  it("open the pane that holds a link's section", () => {
    for (const pane of DESIGN_PANES) {
      for (const section of PANE_SECTIONS[pane]) {
        expect(paneOfSection(section)).toBe(pane);
      }
    }
    expect(paneOfSection("eye-colors")).toBe("eyes");
    expect(paneOfSection("padding")).toBe("export");
    expect(paneOfSection("halo")).toBe("effects");
  });

  it("keep the tabs: Content, Art and Generate as they were, Settings at the logo", () => {
    expect(paneOfTab("content", "dots")).toBe("content");
    expect(paneOfTab("art", "dots")).toBe("art");
    expect(paneOfTab("ai", "dots")).toBe("ai");
    expect(paneOfTab("settings", "dots")).toBe("logo");
    expect(paneOfTab("customisations", "frame")).toBe("frame");
  });

  it("write a ?tab= the playground already knows for every pane", () => {
    for (const pane of PANES) {
      expect(CONTROL_TABS).toContain(tabOfPane(pane));
    }
    for (const pane of DESIGN_PANES) {
      expect(tabOfPane(pane)).toBe("customisations");
      expect(paneOfTab(tabOfPane(pane), pane)).toBe(pane);
    }
  });

  it("show every pane in one of the three steps, and every design pane but the styles in one group", () => {
    expect(STEPS).toEqual(["content", "design", "download"]);
    expect(stepOfPane("content")).toBe("content");
    expect(stepOfPane("export")).toBe("download");
    for (const pane of PANES) {
      if (pane === "content" || pane === "export") continue;
      expect(stepOfPane(pane)).toBe("design");
    }
    for (const pane of DESIGN_PANES) {
      if (pane === "style" || pane === "export") {
        expect(groupOfPane(pane)).toBeNull();
      } else {
        expect(DESIGN_GROUPS.map((group) => group.id)).toContain(
          groupOfPane(pane),
        );
      }
    }
    // Art opens in place as a group; Generate has its own view
    expect(groupOfPane("art")).toBe("art");
    expect(groupOfPane("ai")).toBeNull();
  });
});
