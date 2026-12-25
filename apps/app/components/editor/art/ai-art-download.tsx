"use client";

import { track } from "@repo/analytics";
import { toast } from "@repo/design-system";
import {
  ModuleOrbit,
  ShapeMorph,
} from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@repo/design-system/components/ui/revola";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@repo/design-system/components/ui/toggle-group";
import { cn } from "@repo/design-system/lib/utils";
import { ArchiveBox, Gallery, Image, Import, Printer } from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toggleTileClass } from "@/components/editor/control-sections/toggle-tile";
import { DialogCloseButton } from "@/components/editor/dialog-close-button";
import { SeeItOnButton } from "@/components/mockups/see-it-on";
import type { AIArtRun } from "@/components/sections/ai-art/ai-art-run";
import {
  type AIArtVariant,
  ART_PRINT_SIZE,
} from "@/components/sections/ai-art/config";
import { downloadImage } from "@/components/sections/ai-art/image-utils";
import { ART_PRINT_DPI, ART_WEB_SIZE, printFacts } from "@/lib/art-print/pack";
import { artMockupCode } from "@/lib/mockups/codes";
import { soundEvent } from "@/lib/sound/emit";
import { offerPostDownloadUpgrade } from "@/store/post-download-upgrade-store";
import { useArtPrint } from "./ai-art-download-print";
import { applyResultAsImageQR } from "./art-canvas";

type ArtFormat = "png" | "print" | "pack";

/** The print copy's width, cm (the same for every result). */
const PRINT_CM = printFacts(ART_PRINT_SIZE, ART_PRINT_DPI, 1).widthMm / 10;

/**
 * The download dialog while an AI art result covers the preview: the image as
 * PNG, the print-size PNG, or the print pack (lib/art-print: enlarged, its
 * code sharpened again and checked to scan, with a PDF, a web JPG and the
 * plain code as SVG).
 */
export function AIArtDownloadDialog({
  open,
  onOpenChange,
  result,
  variant,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  result: AIArtRun;
  variant: AIArtVariant;
}) {
  const t = useTranslations("editor.art.aiArtDownload");
  const tp = useTranslations("editor.art.artPrint");
  const [format, setFormat] = useState<ArtFormat>("png");
  const [busy, setBusy] = useState<"image-qr" | null>(null);
  const print = useArtPrint("playground");
  const working = busy !== null || print.busy !== null;

  const download = async () => {
    if (format === "png") {
      downloadImage(variant.imageUrl, `qrdx-ai-art-${variant.seed}`);
      track("qr_downloaded", { format: "ai-art", source: "playground" });
      offerPostDownloadUpgrade();
      onOpenChange(false);
      return;
    }
    const done = await print.download(
      format === "pack" ? "pack" : "png",
      result,
      variant,
    );
    if (done) {
      offerPostDownloadUpgrade();
      onOpenChange(false);
    }
  };

  const turnIntoImageQR = async () => {
    setBusy("image-qr");
    try {
      await applyResultAsImageQR(variant.imageUrl);
      soundEvent("apply");
      // The dialog stays: it now offers every format for the vector code.
      toast.success(t("nowAnImageQrCode"), {
        description: t("pickSvgPdfOrEps"),
      });
    } catch {
      toast.error(t("couldntTurnThisImageInto"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <ResponsiveDialog onOpenChange={onOpenChange} open={open}>
      <ResponsiveDialogContent className="max-h-[92dvh] gap-0 overflow-hidden p-0 sm:max-w-[34rem] dark:!border-border">
        <ResponsiveDialogHeader className="flex-row items-start gap-3 px-6 pt-1 pb-0 text-start sm:pt-6">
          <div className="min-w-0 flex-1 space-y-1">
            <ResponsiveDialogTitle>{t("downloadAiArt")}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              {tp("description")}
            </ResponsiveDialogDescription>
          </div>
          <DialogCloseButton className="-mt-1 -me-2 hidden sm:inline-flex" />
        </ResponsiveDialogHeader>

        <div className="grid gap-6 overflow-y-auto px-6 py-6 sm:grid-cols-[9rem_1fr]">
          <img
            alt={t("aiGeneratedQrCodeArtwork", { text: result.text })}
            className="mx-auto aspect-square w-full max-w-36 rounded-[14px] border object-cover"
            height={variant.height}
            src={variant.imageUrl}
            width={variant.width}
          />
          <div className="min-w-0 space-y-4">
            <ToggleGroup
              aria-label={t("format")}
              className="grid w-full grid-cols-3"
              onValueChange={(next) => next && setFormat(next as ArtFormat)}
              spacing={2}
              type="single"
              value={format}
            >
              <ToggleGroupItem
                className={cn(toggleTileClass, "h-16 flex-col gap-0.5 px-2")}
                value="png"
              >
                <span className="flex items-center gap-1.5 text-xs font-medium">
                  <Image className="size-4" />
                  PNG
                </span>
                <span className="text-muted-foreground text-[11px] tabular-nums">
                  {t("widthPx", { width: variant.width })}
                </span>
              </ToggleGroupItem>
              <ToggleGroupItem
                className={cn(toggleTileClass, "h-16 flex-col gap-0.5 px-2")}
                value="print"
              >
                <span className="flex items-center gap-1.5 text-xs font-medium">
                  <Printer className="size-4" />
                  {tp("printPng")}
                </span>
                <span className="text-muted-foreground text-[11px] tabular-nums">
                  {tp("printPngDetail", { size: ART_PRINT_SIZE, cm: PRINT_CM })}
                </span>
              </ToggleGroupItem>
              <ToggleGroupItem
                className={cn(toggleTileClass, "h-16 flex-col gap-0.5 px-2")}
                value="pack"
              >
                <span className="flex items-center gap-1.5 text-xs font-medium">
                  <ArchiveBox className="size-4" />
                  {tp("printPack")}
                </span>
                <span className="text-muted-foreground text-[11px]">
                  {tp("printPackDetail")}
                </span>
              </ToggleGroupItem>
            </ToggleGroup>
            {format !== "png" && (
              <p className="text-muted-foreground text-xs text-pretty">
                {tp("printNote", { cm: PRINT_CM })}
                {format === "pack" &&
                  ` ${tp("packNote", { web: ART_WEB_SIZE })}`}
              </p>
            )}
            <div className="flex flex-col gap-2">
              <Button disabled={working} onClick={download}>
                {print.busy ? <ModuleOrbit aria-hidden /> : <Import />}
                {print.busy
                  ? print.stepLabel
                  : format === "png"
                    ? t("downloadPng")
                    : format === "pack"
                      ? tp("downloadPrintPack")
                      : tp("downloadPrintPng")}
              </Button>
              <Button
                disabled={working}
                onClick={turnIntoImageQR}
                variant="outline"
              >
                {busy === "image-qr" ? <ShapeMorph aria-hidden /> : <Gallery />}
                {t("useAsImageQr")}
              </Button>
              <SeeItOnButton
                disabled={working}
                getCode={() => artMockupCode(variant.imageUrl, result)}
                source="playground"
                variant="ghost"
              />
            </div>
          </div>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
