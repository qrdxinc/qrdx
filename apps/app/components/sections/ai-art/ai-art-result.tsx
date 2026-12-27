"use client";

import { track } from "@repo/analytics";
import {
  AssemblingCode,
  FinderTrace,
  ModuleOrbit,
} from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import {
  ArchiveBox,
  Gallery,
  Import,
  InfoCircle,
  Lock,
  MedalStar,
  ScanBarcode,
  TickCircle,
  Warning2,
} from "iconsax-reactjs";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useArtPrint } from "@/components/editor/art/ai-art-download-print";
import {
  ArtViewToggle,
  PlainCodeImage,
  useArtView,
} from "@/components/editor/art/art-view-toggle";
import { SeeItOnButton } from "@/components/mockups/see-it-on";
import { artMockupCode } from "@/lib/mockups/codes";
import type { AIArtRun } from "./ai-art-run";
import { ArtDownloadOffer } from "./art-download-offer";
import {
  type AIArtCredits,
  type AIArtVariant,
  ART_QR_VISIBILITY,
} from "./config";
import {
  checkScannable,
  downloadImage,
  pickBestScannable,
  type ScanCheckResult,
  type ScanStatus,
} from "./image-utils";

export type { AIArtRun } from "./ai-art-run";

interface AIArtResultPanelProps {
  result: AIArtRun | null;
  isGenerating: boolean;
  /** Scene and photo modes' step, in place of the generic text */
  progress?: string | null;
  /** Variants the current run will return, for placeholders */
  pendingVariations: number;
  onRetryClearer: (variant: AIArtVariant) => void;
  /** Unset when the art model ignores seeds: there's nothing to lock */
  onLockSeed?: (seed: number) => void;
  /**
   * What the empty square shows until the visitor types or picks anything
   * in the studio (the page's idle example); the plain message after that.
   */
  idle?: ReactNode;
  /** The account's images this month: Free is offered Pro after a download */
  credits: AIArtCredits | null;
  /** The style preset `result` was painted in, when it was one */
  style: string | null;
}

/** Controls whose use means the visitor has taken the studio over. */
const STUDIO_CONTROLS =
  'button, input, textarea, select, label, [role="option"], [role="radio"], [role="tab"], [role="slider"]';

export function AIArtResultPanel({
  result,
  isGenerating,
  progress,
  pendingVariations,
  onRetryClearer,
  onLockSeed,
  idle,
  credits,
  style,
}: AIArtResultPanelProps) {
  const t = useTranslations("aiArt.aiArtResult");
  const square = useRef<HTMLDivElement>(null);
  const [touched, setTouched] = useState(false);

  // The idle example goes for good at the first sign of the visitor at work.
  useEffect(() => {
    if (!idle || touched) return;
    const studio = square.current?.closest("[data-art-studio]");
    if (!studio) return;
    const take = (event: Event) => {
      if (event.type === "input") setTouched(true);
      else if (
        event.target instanceof Element &&
        event.target.closest(STUDIO_CONTROLS)
      ) {
        setTouched(true);
      }
    };
    studio.addEventListener("input", take);
    studio.addEventListener("pointerdown", take);
    studio.addEventListener("keydown", take);
    return () => {
      studio.removeEventListener("input", take);
      studio.removeEventListener("pointerdown", take);
      studio.removeEventListener("keydown", take);
    };
  }, [idle, touched]);
  const tp = useTranslations("editor.art.artPrint");
  const [checks, setChecks] = useState<(ScanCheckResult | undefined)[]>([]);
  const [selected, setSelected] = useState(0);
  // The run whose image was downloaded: the offer goes with it.
  const [downloaded, setDownloaded] = useState<AIArtRun | null>(null);
  const print = useArtPrint("ai_art");
  const artView = useArtView();
  const best = pickBestScannable(checks);

  useEffect(() => {
    if (!result) return;
    let cancelled = false;
    setChecks([]);
    setSelected(0);
    // Every image was decoded on the server; the browser scores how well
    // each one survives shrinking and blur, and picks the best.
    result.variants.forEach((variant, index) => {
      checkScannable(variant.imageUrl, result.text).then((check) => {
        if (cancelled) return;
        setChecks((previous) => {
          const next = [...previous];
          next[index] = check;
          return next;
        });
      });
    });
    return () => {
      cancelled = true;
    };
  }, [result]);

  const allChecked =
    result?.variants.every((_, index) => checks[index] !== undefined) ?? false;
  useEffect(() => {
    if (allChecked && best >= 0) setSelected(best);
  }, [allChecked, best]);

  const variant = result?.variants[selected];
  const check = checks[selected];

  const handleDownload = () => {
    if (!variant) return;
    downloadImage(variant.imageUrl, `qrdx-ai-art-${variant.seed}`);
    track("qr_downloaded", { format: "ai-art", source: "ai_art" });
    setDownloaded(result);
  };

  const handlePrintPack = () => {
    if (!(variant && result)) return;
    void print.download("pack", result, variant);
    setDownloaded(result);
  };
  const viewing = Boolean(result && variant && !isGenerating);

  return (
    <div className="flex flex-col gap-4">
      <div
        className="bg-muted relative aspect-square w-full overflow-hidden rounded-xl border"
        ref={square}
      >
        {variant && result && viewing && artView.view === "code" ? (
          <PlainCodeImage
            imageUrl={variant.imageUrl}
            mode={result.mode}
            side={variant.width}
            text={result.text}
          />
        ) : variant && result ? (
          <img
            alt={t("aiGeneratedQrCodeArtwork", { text: result.text })}
            className="size-full object-cover"
            height={variant.height}
            src={variant.imageUrl}
            width={variant.width}
          />
        ) : idle && !touched && !isGenerating ? (
          idle
        ) : (
          <div className="text-muted-foreground flex size-full flex-col items-center justify-center gap-2 p-6 text-center text-sm">
            <Gallery className="size-8" />
            {t("yourQrArtWillAppear")}
          </div>
        )}

        {isGenerating && (
          <div className="bg-background/80 absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center backdrop-blur-sm">
            <AssemblingCode label={t("generating")} />
            <p className="text-sm font-medium">
              {progress ?? (
                <>
                  {t("generating")}{" "}
                  {pendingVariations > 1
                    ? t("pendingvariationsVariations", { pendingVariations })
                    : t("yourArtwork")}
                  …
                </>
              )}
            </p>
            <p className="text-muted-foreground text-xs">
              {t("eachImageIsCheckedTo")}
            </p>
          </div>
        )}
      </div>

      {viewing && <ArtViewToggle className="self-start" state={artView} />}

      {result && result.variants.length > 1 && (
        <div
          aria-label={t("variations")}
          className="grid grid-cols-4 gap-2"
          role="listbox"
        >
          {result.variants.map((item, index) => (
            <button
              aria-label={
                onLockSeed
                  ? t("variationValueSeedSeed", {
                      value: index + 1,
                      seed: item.seed,
                    })
                  : t("variationValue", { value: index + 1 })
              }
              aria-selected={index === selected}
              className={cn(
                "relative aspect-square overflow-hidden rounded-lg border transition-all",
                index === selected
                  ? "border-foreground ring-foreground/15 ring-2"
                  : "hover:border-foreground/30",
              )}
              key={`${item.seed}-${index}`}
              onClick={() => setSelected(index)}
              role="option"
              type="button"
            >
              <img
                alt=""
                className="size-full object-cover"
                src={item.imageUrl}
              />
              <StatusDot status={checks[index]?.status ?? "checking"} />
              {index === best && (
                <span className="bg-foreground text-background absolute inset-e-1 bottom-1 inset-s-1 rounded-full px-1 py-0.5 text-center text-[10px] font-medium">
                  {t("bestScannable")}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {result && variant && !isGenerating && (
        <>
          <ScanStatusCard
            blend={variant.blend}
            blendStrength={variant.blendStrength}
            isBest={selected === best && result.variants.length > 1}
            score={check?.score ?? null}
            status={check?.status ?? "checking"}
          />

          <div className="flex flex-wrap gap-2">
            <Button onClick={handleDownload}>
              <Import />
              {t("download")}
            </Button>
            <Button
              disabled={print.busy !== null}
              onClick={handlePrintPack}
              title={tp("printPackDetail")}
              variant="outline"
            >
              {print.busy ? <ModuleOrbit aria-hidden /> : <ArchiveBox />}
              {print.busy ? print.stepLabel : tp("printPack")}
            </Button>
            <SeeItOnButton
              getCode={() => artMockupCode(variant.imageUrl, result)}
              source="ai_art"
            />
            {result.visibility < ART_QR_VISIBILITY.max && (
              <Button onClick={() => onRetryClearer(variant)} variant="outline">
                <ScanBarcode />
                {t("retryWithAClearerCode")}
              </Button>
            )}
            {onLockSeed && (
              <Button onClick={() => onLockSeed(variant.seed)} variant="ghost">
                <Lock />
                {t("lockSeedSeed", { seed: variant.seed })}
              </Button>
            )}
          </div>

          {downloaded === result && (
            <ArtDownloadOffer
              credits={credits}
              style={style}
              text={result.text}
            />
          )}

          <p className="text-muted-foreground text-xs">
            {t("resultSummary", {
              visibility: result.visibility,
              creativity: result.creativity,
              width: variant.width,
              failed: result.failed,
            })}
          </p>
        </>
      )}
    </div>
  );
}

export const STATUS_COLORS: Record<ScanStatus, string> = {
  checking: "bg-muted-foreground/60",
  scannable: "bg-emerald-500",
  mismatch: "bg-red-500",
  unreadable: "bg-amber-500",
  unverified: "bg-muted-foreground",
};

export function StatusDot({ status }: { status: ScanStatus }) {
  return (
    <span
      aria-hidden
      className={cn(
        "ring-background absolute top-1.5 inset-e-1.5 size-2.5 rounded-full ring-2",
        STATUS_COLORS[status],
        status === "checking" && "animate-pulse",
      )}
    />
  );
}

// Titles and descriptions: aiArt.aiArtResult.status.<status>.
export const SCAN_STATUS: Record<ScanStatus, { icon: ReactNode }> = {
  checking: {
    icon: <FinderTrace className="size-4" />,
  },
  scannable: {
    icon: (
      <TickCircle className="size-4 text-emerald-600 dark:text-emerald-400" />
    ),
  },
  unreadable: {
    icon: <Warning2 className="size-4 text-amber-600 dark:text-amber-400" />,
  },
  mismatch: {
    icon: <Warning2 className="size-4 text-amber-600 dark:text-amber-400" />,
  },
  unverified: {
    icon: <InfoCircle className="text-muted-foreground size-4" />,
  },
};

export function ScanStatusCard({
  status,
  score,
  isBest,
  blend,
  blendStrength,
}: {
  status: ScanStatus;
  score: number | null;
  isBest: boolean;
  blend: AIArtVariant["blend"];
  blendStrength: number;
}) {
  const t = useTranslations("aiArt.aiArtResult");
  const { icon } = SCAN_STATUS[status];
  const title = t(`status.${status}.title`);
  const description = t(`status.${status}.description`);
  return (
    <output
      aria-live="polite"
      className="flex items-start gap-3 rounded-lg border p-3"
    >
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="flex flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {title}
          {score !== null && (
            <span className="text-muted-foreground font-normal tabular-nums">
              {t("scanScoreScore", { score })}
            </span>
          )}
          {isBest && (
            <span className="bg-muted text-foreground inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs">
              <MedalStar className="size-3" />
              {t("bestOfThisRun")}
            </span>
          )}
        </span>
        <span className="text-muted-foreground text-xs">{description}</span>
        {blend === "least" && (
          <span className="text-muted-foreground text-xs">
            {t("theModelsImageDidntScan", {
              value: Math.round(blendStrength * 100),
            })}
          </span>
        )}
        {blend === "image-qr" && (
          <span className="text-muted-foreground text-xs">
            {t("theModelsImageDidntScan2")}
          </span>
        )}
      </span>
    </output>
  );
}
