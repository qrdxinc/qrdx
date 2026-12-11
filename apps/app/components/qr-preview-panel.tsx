"use client";

import { CANONICAL_ORIGIN } from "@repo/config";
import { cn } from "@repo/design-system/lib/utils";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { getFrameDimensions, isFrameActive, type ScanScoreResult } from "qrdx";
import type React from "react";
import { lazy, useRef, useState } from "react";
import { getTypeIcon } from "@/components/editor/content-type-icons";
import { TypeMark } from "@/components/editor/type-mark";
import { useContentText } from "@/components/i18n/content-text";
import { editorCodeProps } from "@/lib/qr-design/props";
import { useQREditorStore } from "@/store/editor-store";
import { CONTENT_TYPES_METADATA } from "@/types/qr-content";
import type { QRStyle } from "@/types/theme";
import { ArtCanvas, useShownArt } from "./editor/art/art-canvas";
import { FrameTextOverlay } from "./editor/frame-inline/frame-text-overlay";
import { PartOverlay } from "./editor/part-inline/part-overlay";
import { usePhotoScanDialogStore } from "./editor/photo-scan-dialog-store";
import { previewEditors } from "./editor/preview-editors";
import { ScanScoreBadge } from "./editor/scan-score";
import ExamplesPreviewContainer from "./editor/theme-preview/examples-preview-container";

interface QRPreviewPanelProps {
  style: Partial<QRStyle>;
  /**
   * No enter animation. The server snapshot (components/editor/editor-snapshot.tsx)
   * never runs one, so it renders the settled look.
   */
  still?: boolean;
  /**
   * The sample as an image file instead of a drawn code, for the server
   * snapshot: an <img> is the page's largest paint, an inline SVG isn't.
   * Only for the default look, which the file shows.
   */
  sampleSrc?: string;
  /**
   * The canvas's first row, what the code opens, leads back to the Content
   * pane through this (the playground's editor passes it).
   */
  onOpenContent?: () => void;
  /**
   * The stage is where the season's chips and corner character go
   * (components/seasonal/playground-layer.tsx): the phone editor's, whose
   * canvas is mostly the code. On desktop the canvas column is.
   */
  seasonCanvas?: boolean;
}

const QRCode = lazy(() =>
  import("@/lib/qrdx-lazy/qr-code").then((module) => ({
    default: module.QRCode,
  })),
);

/**
 * What the preview encodes until there's content: our own site, so a scan
 * of the sample lands somewhere harmless. It is drawn sharp, exactly as a
 * real code, with a "Sample" label under it, and it never reaches a
 * download (Download, Copy SVG and the dialog read the store's value, which
 * stays empty).
 */
export const SAMPLE_PREVIEW_VALUE = CANONICAL_ORIGIN;

/** The scan score popover's "Check a photo of the print" (PhotoScanDialog). */
const openPhotoCheck = () => usePhotoScanDialogStore.getState().setOpen(true);

/** A scan check's one-click fix: one change to the design, as a control makes. */
const changeStyle = (change: Partial<QRStyle>) => {
  const { themeState, setThemeState } = useQREditorStore.getState();
  setThemeState({ ...themeState, styles: { ...themeState.styles, ...change } });
};

function SampleLabel({ className }: { className?: string }) {
  const t = useTranslations("editor.qrPreviewPanel");
  const contentType = useQREditorStore((state) => state.contentType);
  return (
    <p className={cn("qx-pg-sample", className)}>
      <span className="qx-pg-sample-tag">{t("sample")}</span>
      <span className="truncate">
        {contentType === "url"
          ? t("addYourLinkToMake")
          : t("addYourDetailsToMake")}
      </span>
    </p>
  );
}

/**
 * The canvas's first cell: what the code opens (its type and the content,
 * or the sample's hint), a way back to the Content pane.
 */
function ContentChip({ onOpen }: { onOpen: () => void }) {
  const tc = useContentText();
  const t = useTranslations("editor.qrPreviewPanel");
  const contentType = useQREditorStore((state) => state.contentType);
  const value = useQREditorStore((state) => state.value);
  const type = CONTENT_TYPES_METADATA.find((item) => item.type === contentType);
  const shown = value.trim();
  return (
    <button
      className="qx-pg-chip"
      // A season's characters keep off it (components/seasonal/playground-layer.tsx)
      data-season-keep-clear=""
      onClick={onOpen}
      type="button"
    >
      <TypeMark
        className="qx-pg-chip-mark"
        fallbackIcon={getTypeIcon(type?.icon)}
        size={28}
        type={type?.type}
      />
      <span className="qx-pg-chip-type">{type ? tc(type.label) : null}</span>
      <span className="qx-pg-chip-value" dir="auto">
        {shown || t("sample")}
      </span>
    </button>
  );
}

/** The square cells of the score meter: one per 5 points. */
const METER_CELLS = 20;

/**
 * Under the code: the scan score as a big number and a row of modules,
 * beside the badge that opens its checks, fixes and the photo check
 * (components/editor/scan-score.tsx, which the marketing site shares).
 */
function ScoreStrip({
  style,
  value,
}: {
  style: Partial<QRStyle>;
  value: string;
}) {
  const [result, setResult] = useState<ScanScoreResult | null>(null);
  const filled = result ? Math.round((result.score / 100) * METER_CELLS) : 0;
  return (
    <div className="qx-pg-score" data-season-keep-clear="">
      <b aria-hidden className="qx-pg-score-n">
        {result ? result.score : "--"}
      </b>
      <div className="qx-pg-score-tx">
        <ScanScoreBadge
          className="qx-pg-score-badge"
          onCheckPhoto={openPhotoCheck}
          onResult={setResult}
          onStyleChange={changeStyle}
          style={style}
          value={value}
        />
        <span aria-hidden className="qx-pg-meter">
          {Array.from({ length: METER_CELLS }, (_, index) => (
            <i data-on={index < filled ? "" : undefined} key={index} />
          ))}
        </span>
      </div>
    </div>
  );
}

const QRPreviewPanel: React.FC<QRPreviewPanelProps> = ({
  style,
  still,
  sampleSrc,
  onOpenContent,
  seasonCanvas = false,
}) => {
  const storedValue = useQREditorStore((state) => state.value);
  const hasContent = storedValue.trim().length > 0;
  const value = hasContent ? storedValue : SAMPLE_PREVIEW_VALUE;
  const rootRef = useRef<HTMLDivElement>(null);
  const shownArt = useShownArt();
  const editors = previewEditors({
    hasContent,
    frameActive: isFrameActive(style.frame),
  });

  // Keep a framed code inside the same 512px box as a plain one
  const framed = getFrameDimensions(512, style.frame);
  const previewScale = (4 * 512) / Math.max(framed.width, framed.height);

  return (
    <div className="qx-pg-canvas">
      {onOpenContent && (
        <div className="qx-pg-ctop">
          <ContentChip onOpen={onOpenContent} />
        </div>
      )}
      {/* The stage: the code, with the parts' editors over it */}
      <div
        className="qx-pg-stage"
        data-season-canvas={seasonCanvas ? "" : undefined}
        ref={rootRef}
      >
        {/* Room round the code for the four-corner mark; the seasonal style
            strip sits over the top edge. */}
        <div className="qx-pg-stage-in relative isolate flex size-full items-center justify-center overflow-hidden px-6 py-5 md:px-14 md:py-12">
          <ExamplesPreviewContainer className="size-full">
            <AnimatePresence mode="wait">
              <motion.div
                key={hasContent ? value : "sample"}
                initial={still ? false : { filter: "blur(2px)", opacity: 0.4 }}
                animate={{ filter: "blur(0px)", opacity: 1 }}
                exit={{ filter: "blur(2px)", opacity: 0.4 }}
                transition={{ duration: 0.1 }}
                className="relative flex size-full items-center justify-center [container-type:size]"
              >
                {/* Fit the whole code (and frame) in the stage: on phones the
                    editor sheet leaves a short area, and a fixed 512px code
                    was cropped at the bottom. The SVG scales by its viewBox.
                    The sample is drawn sharp, like a real code: the first
                    thing a visitor sees is the product, and the label under
                    it says it is a sample. */}
                <div
                  aria-hidden={hasContent ? undefined : true}
                  className="qx-pg-code relative flex items-center justify-center [&>img]:size-full [&>svg]:size-full"
                  data-preview-code=""
                  style={{
                    width: "min(100cqw, 100cqh)",
                    height: "min(100cqw, 100cqh)",
                  }}
                >
                  {sampleSrc && !hasContent ? (
                    <img
                      alt=""
                      decoding="async"
                      fetchPriority="high"
                      height={512}
                      src={sampleSrc}
                      width={512}
                    />
                  ) : (
                    <QRCode
                      {...editorCodeProps(style, value)}
                      frameLabelMarkers
                      partMarkers
                      scale={previewScale}
                    />
                  )}
                  {/* The four-corner mark a phone camera draws round a code */}
                  <span aria-hidden className="qx-pg-fc" />
                </div>
              </motion.div>
            </AnimatePresence>
          </ExamplesPreviewContainer>
        </div>
        {/* The eyes, dots, logo, background and frame are edited where
            they're drawn (part-inline/), under the frame text's buttons,
            and frame text too (frame-inline/). Neither on the sample:
            unmounting keeps an open edit and closes it. */}
        {editors.parts && (
          <PartOverlay
            disabled={shownArt.visible}
            frame={isFrameActive(style.frame)}
            rootRef={rootRef}
          />
        )}
        {editors.frameText && (
          <FrameTextOverlay
            disabled={shownArt.visible}
            frame={style.frame}
            rootRef={rootRef}
          />
        )}
        {/* An AI art result from the Art tab covers the code until Back to code. */}
        <ArtCanvas />
      </div>
      <div className="qx-pg-scorebar">
        {hasContent ? (
          <ScoreStrip style={style} value={value} />
        ) : (
          <SampleLabel />
        )}
      </div>
    </div>
  );
};

export default QRPreviewPanel;
