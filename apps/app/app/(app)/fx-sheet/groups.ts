// How the gallery (page.tsx) groups the generated sets. tests/fx checks
// every set in generated/ascii/index.ts is listed here, so a new set shows
// up for review.

import { ASCII_SETS } from "@/generated/ascii";

export interface SheetGroup {
  label: string;
  names: string[];
}

export const SHEET_GROUPS: readonly SheetGroup[] = [
  { label: "Hero", names: ["hero-resolve", "hero-resolve-narrow", "scatter"] },
  {
    label: "Strips and lines",
    names: ["strip-timing", "footer-timing", "changelog-ladder"],
  },
  {
    label: "Feature ornaments",
    names: ASCII_SETS.filter((s) => s.name.startsWith("orn-")).map(
      (s) => s.name,
    ),
  },
  {
    label: "Pricing",
    names: ["pricing-l", "pricing-m", "pricing-q", "pricing-h"],
  },
  { label: "Call to action", names: ["cta-sticker", "cta-sticker-narrow"] },
  { label: "States", names: ["loading", "signin-resolve", "lost-resolve"] },
  { label: "Headers", names: ["blog-header"] },
];
