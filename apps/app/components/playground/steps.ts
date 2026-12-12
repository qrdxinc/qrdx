import type { DesignPane, Pane } from "./panes";

/**
 * The panel's three moves, in order: what the code opens, how it looks,
 * and getting the file. Every pane belongs to one of them (panes.ts), so
 * links, keys and the URL keep working as they did.
 */
export const STEPS = ["content", "design", "download"] as const;
export type Step = (typeof STEPS)[number];

/** The step a pane is shown in. */
export function stepOfPane(pane: Pane): Step {
  if (pane === "content") return "content";
  if (pane === "export") return "download";
  return "design";
}

/**
 * The groups of controls under the Design step's styles, top to bottom.
 * Each opens in place and shows its current value while closed; opening one
 * opens its first pane, so ?tab=, ?section= and the keys still say where
 * you are.
 */
export const DESIGN_GROUPS = [
  { id: "dots-eyes", panes: ["dots", "eyes"] },
  { id: "colors", panes: ["colors"] },
  { id: "logo", panes: ["logo"] },
  { id: "frame", panes: ["frame"] },
  { id: "effects", panes: ["effects"] },
  { id: "art", panes: ["art"] },
] as const satisfies readonly {
  id: string;
  panes: readonly (DesignPane | "art")[];
}[];

export type DesignGroup = (typeof DESIGN_GROUPS)[number]["id"];

/** The group a pane opens, or null for the styles (and Generate, which has its own view). */
export function groupOfPane(pane: Pane): DesignGroup | null {
  for (const group of DESIGN_GROUPS) {
    if ((group.panes as readonly Pane[]).includes(pane)) return group.id;
  }
  return null;
}
