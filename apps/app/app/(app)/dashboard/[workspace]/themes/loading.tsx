import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import {
  type ThemesData,
  ThemesView,
} from "@/app/(app)/dashboard/themes/_components/themes-view";
import type { SavedTheme } from "@/app/(app)/dashboard/themes/_lib/theme";
import type { ThemeStyles } from "@/types/theme";

/**
 * The Themes skeleton: the page's own view (themes-view.tsx) from a sample
 * shaped like the docs' Harbor Lane Coffee workspace, a team workspace with
 * its shared themes above your own, one of them the default, drawn as bars
 * by LoadingRegion's skeleton.
 */

const DATE = new Date("2026-11-20T10:00:00.000Z");

const SQUARE: ThemeStyles = {
  bgColor: "#FFFFFF",
  fgColor: "#0B0B0C",
  bodyPattern: "square",
  cornerEyePattern: "square",
  cornerEyeDotPattern: "square",
  level: "M",
  margin: 4,
};

const ROUNDED: ThemeStyles = {
  ...SQUARE,
  fgColor: "#1B3FAF",
  bodyPattern: "rounded",
  cornerEyePattern: "rounded",
  cornerEyeDotPattern: "rounded",
};

const theme = (
  index: number,
  name: string,
  scope: SavedTheme["scope"],
  style: ThemeStyles,
  isDefault = false,
): SavedTheme => ({
  id: `sample-${index}`,
  userId: "sample",
  name,
  organizationId: scope === "team" ? "sample" : null,
  isDefault,
  style,
  createdAt: DATE,
  updatedAt: DATE,
  isPublished: false,
  scope,
  canEdit: true,
  isActiveDefault: isDefault,
});

const SAMPLE: ThemesData = {
  personalPlan: "pro",
  teamThemes: [
    theme(1, "Harbor Lane house", "team", ROUNDED, true),
    theme(2, "Window sign", "team", SQUARE),
    theme(3, "Bean label", "team", ROUNDED),
    theme(4, "Menu board", "team", SQUARE),
  ],
  personalThemes: [
    theme(5, "Lisbon blue", "personal", ROUNDED),
    theme(6, "Market stall", "personal", SQUARE),
    theme(7, "Tasting notes", "personal", ROUNDED),
  ],
  team: {
    name: "Harbor Lane Coffee",
    canManage: true,
    readOnly: false,
    themesAllowed: true,
    canUpgrade: true,
    planName: "Pro",
  },
};

export default function ThemesLoading() {
  return (
    <LoadingRegion className="space-y-0">
      <ThemesView data={SAMPLE} />
    </LoadingRegion>
  );
}
