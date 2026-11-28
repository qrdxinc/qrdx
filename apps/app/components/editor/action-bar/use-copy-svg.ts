"use client";

import { track } from "@repo/analytics";
import { toast } from "@repo/design-system";
import { useTranslations } from "next-intl";
import { getQRData, getSVGString } from "qrdx";
import { useCallback, useState } from "react";
import { emitSound } from "@/components/editor/sound";
import { DEFAULT_QR_LOGO } from "@/lib/constants";
import { styleEngineOptions } from "@/lib/qr-design/engine-options";
import { useQREditorStore } from "@/store/editor-store";

/**
 * Copies the design as SVG text: the More menu's "Copy SVG" (the C shortcut
 * does the same in use-playground-shortcuts.tsx). Nothing to copy while the
 * preview is a sample.
 */
export function useCopySvg() {
  const t = useTranslations("editor.actionBar.copySvgButton");
  const canCopy = useQREditorStore((state) => state.value.trim() !== "");
  const [copied, setCopied] = useState(false);

  const copy = useCallback(async () => {
    const { themeState, value } = useQREditorStore.getState();
    if (!value.trim()) return;
    try {
      const qrProps = {
        ...getQRData({
          value,
          fgColor: themeState.styles.fgColor,
          bgColor: themeState.styles.bgColor,
          eyeColor: themeState.styles.eyeColor,
          dotColor: themeState.styles.dotColor,
          bodyPattern: themeState.styles.bodyPattern,
          hideLogo: !themeState.styles.showLogo,
          logo: themeState.styles.customLogo ?? DEFAULT_QR_LOGO,
          level: themeState.styles.level,
          margin: themeState.styles.margin,
          ...styleEngineOptions(themeState.styles, value),
        }),
        level: themeState.styles.level,
        cornerEyePattern: themeState.styles.cornerEyePattern,
        cornerEyeDotPattern: themeState.styles.cornerEyeDotPattern,
        margin: themeState.styles.margin,
        frame: themeState.styles.frame,
      };

      const svgContent = await getSVGString(qrProps);
      await navigator.clipboard.writeText(svgContent);
      setCopied(true);
      emitSound("copy");
      track("qr_copied", { format: "svg", source: "playground" });
      toast.success(t("svgCopiedToClipboard"));
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Error copying SVG:", error);
      toast.error(t("failedToCopySvg"));
    }
  }, [t]);

  return { copy, copied, canCopy };
}
