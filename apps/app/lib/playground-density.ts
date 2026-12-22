// How much denser a static payload is than the Dynamic short link, and
// how that moves getScanScore. Module counts are cheap; scoring is the
// same getScanScore the Playground badge uses.

import { getQRSymbol, type ScanScoreResult } from "qrdx";
import { DEFAULT_QR_LOGO } from "@/lib/constants";
import { designQRProps } from "@/lib/qr-design/props";
import { getScanScoreOffPage } from "@/lib/scan-score/off-page";
import type { ThemeStyles } from "@/types/theme";
import { PREVIEW_SHORT_LINK } from "./playground-dynamic";

export interface DensitySide {
  modules: number;
  score: number | null;
  grade: ScanScoreResult["grade"] | null;
}

export interface DensityComparison {
  static: DensitySide;
  dynamic: DensitySide;
  /** Static modules minus Dynamic modules; positive when Dynamic is sparser */
  modulesSaved: number;
}

export function moduleCountFor(value: string, style: ThemeStyles): number {
  if (!value) return 0;
  const logo = style.showLogo
    ? (style.customLogo ?? DEFAULT_QR_LOGO)
    : undefined;
  return getQRSymbol(designQRProps(value, style, logo)).size;
}

export function compareModuleDensity(
  staticValue: string,
  dynamicValue: string,
  style: ThemeStyles,
): DensityComparison {
  const staticModules = moduleCountFor(staticValue, style);
  const dynamicModules = moduleCountFor(
    dynamicValue || PREVIEW_SHORT_LINK,
    style,
  );
  return {
    static: { modules: staticModules, score: null, grade: null },
    dynamic: { modules: dynamicModules, score: null, grade: null },
    modulesSaved: staticModules - dynamicModules,
  };
}

async function scoreValue(
  value: string,
  style: ThemeStyles,
): Promise<Pick<DensitySide, "score" | "grade">> {
  if (!value) return { score: null, grade: null };
  const logo = style.showLogo
    ? (style.customLogo ?? DEFAULT_QR_LOGO)
    : undefined;
  try {
    const result = await getScanScoreOffPage(designQRProps(value, style, logo));
    return { score: result.score, grade: result.grade };
  } catch {
    return { score: null, grade: null };
  }
}

/** Module counts plus getScanScore for the static payload and the short link. */
export async function compareScanDensity(
  staticValue: string,
  dynamicValue: string,
  style: ThemeStyles,
): Promise<DensityComparison> {
  const base = compareModuleDensity(staticValue, dynamicValue, style);
  const [staticScore, dynamicScore] = await Promise.all([
    scoreValue(staticValue, style),
    scoreValue(dynamicValue || PREVIEW_SHORT_LINK, style),
  ]);
  return {
    static: { ...base.static, ...staticScore },
    dynamic: { ...base.dynamic, ...dynamicScore },
    modulesSaved: base.modulesSaved,
  };
}
