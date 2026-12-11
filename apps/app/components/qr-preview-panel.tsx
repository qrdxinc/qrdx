"use client";

import { CANONICAL_ORIGIN } from "@repo/config";
import { useTranslations } from "next-intl";
import { getFrameDimensions, getQRModuleCount, isFrameActive } from "qrdx";
import type React from "react";
import { lazy, useEffect, useMemo, useRef } from "react";
import { getTypeIcon } from "@/components/editor/content-type-icons";
import { useContentText } from "@/components/i18n/content-text";
import { useContentFocusStore } from "@/components/playground/content-focus";
import { usePreviewStyleStore } from "@/components/playground/preview-style-store";
import { MIN_MODULE_MM } from "@/lib/print-size";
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

/** The smallest print we promise a scan at: phones struggle under 2 cm (the download dialog says so too). */
const MIN_PRINT_MM = 20;

/** Under the code until there's content: it's a sample, and where to make it yours. */
function SamplePrompt({ onOpen }: { onOpen?: () => void }) {
  const t = useTranslations("editor.qrPreviewPanel");
  const tp = useTranslations("editor.playground.stage");
  const contentType = useQREditorStore((state) => state.contentType);
  const ask = useContentFocusStore((state) => state.ask);
  return (
    <div className="qx-pg-sample">
      <span className="qx-pg-sample-tag">{t("sample")}</span>
      <span className="qx-pg-sample-tx">
        {contentType === "url"
          ? t("addYourLinkToMake")
          : t("addYourDetailsToMake")}
      </span>
      {onOpen && (
        <button
          className="qx-pg-sample-go"
          onClick={() => {
            onOpen();
            ask();
          }}
          type="button"
        >
          {contentType === "url" ? tp("addLink") : tp("addDetails")}
        </button>
      )}
    </div>
  );
}

/**
 * What the code opens, above it: its type and the content (or the sample's
 * hint), a way back to the Content step.
 */
function ContentChip({ onOpen }: { onOpen: () => void }) {
  const tc = useContentText();
  const t = useTranslations("editor.qrPreviewPanel");
  const contentType = useQREditorStore((state) => state.contentType);
  const value = useQREditorStore((state) => state.value);
  const type = CONTENT_TYPES_METADATA.find((item) => item.type === contentType);
  const TypeIcon = getTypeIcon(type?.icon);
  const shown = value.trim();
  return (
    <button
      className="qx-pg-chip"
      // A season's characters keep off it (components/seasonal/playground-layer.tsx)
      data-season-keep-clear=""
      onClick={onOpen}
      type="button"
    >
      <TypeIcon aria-hidden className="qx-pg-chip-mark" />
      <span className="qx-pg-chip-type">{type ? tc(type.label) : null}</span>
      <span className="qx-pg-chip-value" dir="auto">
        {shown || t("sample")}
      </span>
    </button>
  );
}

/**
 * Under the code, one readable line: the scan score's badge (it opens the
 * checks, fixes and the photo check: components/editor/scan-score.tsx,
 * which the marketing site shares) and the smallest print it scans at,
 * from the code's real module count (qrdx's getQRModuleCount, 0.4 mm a
 * module, never under 2 cm).
 */
function ScoreLine({
  style,
  value,
}: {
  style: Partial<QRStyle>;
  value: string;
}) {
  const t = useTranslations("editor.playground.stage");
  const minCm = useMemo(() => {
    try {
      const modules = getQRModuleCount(editorCodeProps(style, value));
      return Math.max(MIN_PRINT_MM, modules * MIN_MODULE_MM) / 10;
    } catch {
      return null;
    }
  }, [style, value]);
  return (
    <div
      className="qx-pg-score"
      // A season's characters keep off it, and on phones the corner one
      // stands on its top border (components/seasonal/playground-layer.tsx)
      data-season-floor="top"
      data-season-keep-clear=""
    >
      <ScanScoreBadge
        className="qx-pg-score-badge"
        onCheckPhoto={openPhotoCheck}
        onStyleChange={changeStyle}
        style={style}
        value={value}
      />
      {minCm !== null && (
        <span className="qx-pg-score-print">
          {t("printsFrom", { size: Math.ceil(minCm * 10) / 10 })}
        </span>
      )}
    </div>
  );
}

/** The code redraws with a short soft settle when its look changes (not on every keystroke). */
function useRedraw(look: unknown, still?: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (still || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    ref.current?.animate(
      [
        { opacity: 0.55, transform: "scale(0.985)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );
  }, [look, still]);
  return ref;
}

const QRPreviewPanel: React.FC<QRPreviewPanelProps> = ({
  style,
  still,
  sampleSrc,
  onOpenContent,
}) => {
  const tp = useTranslations("editor.playground.stage");
  const storedValue = useQREditorStore((state) => state.value);
  const hasContent = storedValue.trim().length > 0;
  const value = hasContent ? storedValue : SAMPLE_PREVIEW_VALUE;
  // A style the pointer rests on in the Design step, shown until it leaves
  const preview = usePreviewStyleStore((state) => state.style);
  const shown = (!still && preview) || style;
  const rootRef = useRef<HTMLDivElement>(null);
  const codeRef = useRedraw(shown, still);
  const shownArt = useShownArt();
  const editors = previewEditors({
    hasContent,
    frameActive: isFrameActive(shown.frame),
  });

  // Keep a framed code inside the same 512px box as a plain one
  const framed = getFrameDimensions(512, shown.frame);
  const previewScale = (4 * 512) / Math.max(framed.width, framed.height);

  return (
    <div className="qx-pg-canvas" data-previewing={preview ? "" : undefined}>
      {onOpenContent && (
        <div className="qx-pg-ctop">
          <ContentChip onOpen={onOpenContent} />
          {preview && !still && (
            <span className="qx-pg-preview-tag" role="status">
              {tp("previewing")}
            </span>
          )}
        </div>
      )}
      {/* The stage: the code, with the parts' editors over it */}
      <div className="qx-pg-stage" ref={rootRef}>
        <div className="qx-pg-stage-in relative isolate flex size-full items-center justify-center overflow-hidden">
          <ExamplesPreviewContainer className="size-full">
            <div className="relative flex size-full items-center justify-center [container-type:size]">
              {/* Fit the whole code (and frame) in the stage at a size that
                  reads as a printed code, never edge to edge. The SVG scales
                  by its viewBox. The sample is drawn sharp, like a real
                  code; the line under it says it's a sample. */}
              <div
                aria-hidden={hasContent ? undefined : true}
                className="qx-pg-code relative flex items-center justify-center [&>img]:size-full [&>svg]:size-full"
                data-preview-code=""
                ref={codeRef}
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
                    {...editorCodeProps(shown, value)}
                    frameLabelMarkers
                    partMarkers
                    scale={previewScale}
                  />
                )}
              </div>
            </div>
          </ExamplesPreviewContainer>
        </div>
        {/* The eyes, dots, logo, background and frame are edited where
            they're drawn (part-inline/), under the frame text's buttons,
            and frame text too (frame-inline/). Neither on the sample nor
            on a preview: unmounting keeps an open edit and closes it. */}
        {editors.parts && !preview && (
          <PartOverlay
            disabled={shownArt.visible}
            frame={isFrameActive(shown.frame)}
            rootRef={rootRef}
          />
        )}
        {editors.frameText && !preview && (
          <FrameTextOverlay
            disabled={shownArt.visible}
            frame={shown.frame}
            rootRef={rootRef}
          />
        )}
        {/* An AI art result from the Art group covers the code until Back to code. */}
        <ArtCanvas />
      </div>
      <div className="qx-pg-scorebar">
        {hasContent ? (
          <ScoreLine style={style} value={value} />
        ) : (
          <SamplePrompt onOpen={onOpenContent} />
        )}
      </div>
    </div>
  );
};

export default QRPreviewPanel;
