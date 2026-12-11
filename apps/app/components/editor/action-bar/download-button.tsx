"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { Import } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useContentFocusStore } from "@/components/playground/content-focus";
import { usePane } from "@/components/playground/use-pane";
import { TooltipWrapper } from "@/components/tooltip-wrapper";
import { usePreferencesStore } from "@/store/preferences-store";
import { useQREditorStore } from "@/store/editor-store";
import { useDownloadDialogStore } from "./download-dialog-store";

/** The chosen format as the button names it (CMYK TIFF stays TIFF). */
function formatLabel(format: string) {
  if (format === "tiff-cmyk") return "TIFF";
  if (format === "webp") return "WebP";
  return format.toUpperCase();
}

/**
 * Download, the editor's main action: "Download PNG" (or the chosen
 * format), opening the download dialog with every format, size and print
 * option. On the sample there's nothing of the visitor's to download yet,
 * so it opens the Content step with the field focused and a line saying
 * why. Also the D key (components/editor/action-bar.tsx).
 */
export function useDownloadAction() {
  const t = useTranslations("editor.actionBar.downloadButton");
  const format = usePreferencesStore((state) => state.downloadOptions.format);
  const setOpen = useDownloadDialogStore((state) => state.setOpen);
  const { go } = usePane();
  const ask = useContentFocusStore((state) => state.ask);
  const run = () => {
    if (useQREditorStore.getState().value.trim()) {
      setOpen(true);
      return;
    }
    go("content");
    ask("download");
  };
  return {
    label: t("downloadFormat", { format: formatLabel(format) }),
    run,
  };
}

interface DownloadButtonProps {
  className?: string;
  size?: "sm" | "default" | "lg";
  /** Off on touch screens (the phone's bottom bar), where hover never fires. */
  tooltip?: boolean;
}

export function DownloadButton({
  className,
  size = "sm",
  tooltip = true,
}: DownloadButtonProps) {
  const t = useTranslations("editor.actionBar.downloadButton");
  const { label, run } = useDownloadAction();

  const button = (
    <Button className={cn("gap-2", className)} onClick={run} size={size}>
      <Import aria-hidden className="size-4" />
      {label}
    </Button>
  );

  if (!tooltip) return button;
  return (
    <TooltipWrapper label={t("downloadQrCode")} kbd="D" asChild>
      {button}
    </TooltipWrapper>
  );
}
