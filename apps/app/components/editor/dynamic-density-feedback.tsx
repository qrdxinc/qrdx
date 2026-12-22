"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  compareModuleDensity,
  compareScanDensity,
  type DensityComparison,
} from "@/lib/playground-density";
import { PREVIEW_SHORT_LINK } from "@/lib/playground-dynamic";
import { useQREditorStore } from "@/store/editor-store";

const SCORE_DEBOUNCE_MS = 700;

/**
 * Static payload vs Dynamic short link: module count and getScanScore, so
 * a dense vCard (or similar) shows why Dynamic scans more easily.
 */
export function DynamicDensityFeedback({
  staticValue,
  dynamicValue,
}: {
  staticValue: string;
  dynamicValue: string;
}) {
  const t = useTranslations("editor.dynamicLinkToggle");
  const styles = useQREditorStore((state) => state.themeState.styles);
  const [comparison, setComparison] = useState<DensityComparison | null>(null);

  useEffect(() => {
    if (!staticValue) {
      setComparison(null);
      return;
    }
    const dynamic = dynamicValue || PREVIEW_SHORT_LINK;
    setComparison(compareModuleDensity(staticValue, dynamic, styles));
    const timer = window.setTimeout(() => {
      void compareScanDensity(staticValue, dynamic, styles).then(setComparison);
    }, SCORE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [staticValue, dynamicValue, styles]);

  if (!comparison || comparison.static.modules === 0) return null;

  return (
    <p
      className="text-muted-foreground text-xs text-pretty"
      data-dynamic-density=""
    >
      {comparison.static.score !== null && comparison.dynamic.score !== null
        ? t("densityWithScore", {
            staticModules: comparison.static.modules,
            dynamicModules: comparison.dynamic.modules,
            staticScore: comparison.static.score,
            dynamicScore: comparison.dynamic.score,
          })
        : t("densityModules", {
            staticModules: comparison.static.modules,
            dynamicModules: comparison.dynamic.modules,
          })}
    </p>
  );
}
