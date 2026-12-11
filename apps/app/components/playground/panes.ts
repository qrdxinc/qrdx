import { create } from "zustand";
import type { ControlTab, DesignSection } from "@/lib/playground-links";

/**
 * The editor's panes: what the code opens, then the look (the style
 * presets, each group of controls, Art and Generate), then the download.
 * The panel shows them as three steps (steps.ts). Content, Art and
 * Generate are the ?tab= tabs they always were; the others split the old
 * Design tab, so ?tab=customisations (or design) opens the last design
 * pane and ?section= opens the pane that holds the section.
 */
export const PANES = [
  "content",
  "style",
  "dots",
  "eyes",
  "colors",
  "logo",
  "frame",
  "effects",
  "art",
  "ai",
  "export",
] as const;
export type Pane = (typeof PANES)[number];

export type DesignPane = Exclude<Pane, "content" | "art" | "ai">;

/** The Design sections each design pane shows, top to bottom. */
export const PANE_SECTIONS: Record<DesignPane, readonly DesignSection[]> = {
  // The look as a whole: the style presets, no section of its own
  style: [],
  dots: ["dots", "dot-size"],
  eyes: ["eyes", "eye-colors", "eye-shapes"],
  colors: ["colors"],
  // Logo options show under it while a logo is on
  logo: ["logo"],
  frame: ["frame"],
  // What goes round the code
  effects: ["corners", "halo", "shadow"],
  // How it prints and scans, next to Download
  export: ["padding", "error-correction"],
};

/** The pane that holds a Design section (a link's ?section=). */
export function paneOfSection(section: DesignSection): DesignPane {
  for (const pane of Object.keys(PANE_SECTIONS) as DesignPane[]) {
    if (PANE_SECTIONS[pane].includes(section)) return pane;
  }
  return "style";
}

/** The pane a tab shows: a design pane for the Design tab, else the tab's own. */
export function paneOfTab(tab: ControlTab, designPane: DesignPane): Pane {
  if (tab === "content" || tab === "art" || tab === "ai") return tab;
  // The old Settings tab was the logo's
  if (tab === "settings") return "logo";
  return designPane;
}

/** The tab a pane lives under, for ?tab=. */
export function tabOfPane(pane: Pane): ControlTab {
  if (pane === "content" || pane === "art" || pane === "ai") return pane;
  return "customisations";
}

interface DesignPaneStore {
  /** The design pane the Design tab shows (the rail's last pick, or a link's section). */
  pane: DesignPane;
  setPane: (pane: DesignPane) => void;
}

/** In memory: a reload opens the Design tab at the style presets. */
export const useDesignPaneStore = create<DesignPaneStore>()((set) => ({
  pane: "style",
  setPane: (pane) => set({ pane }),
}));
