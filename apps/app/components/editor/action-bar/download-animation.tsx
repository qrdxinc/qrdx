"use client";

// The download dialog's Animated tab: scan-safe presets and GIF / WebM /
// MP4 / Lottie export from the engine (packages/qrdx animation.ts).

import { Label } from "@repo/design-system/components/ui/label";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@repo/design-system/components/ui/toggle-group";
import { cn } from "@repo/design-system/lib/utils";
import { useTranslations } from "next-intl";
import {
  ANIMATION_PRESETS,
  type AnimationExportFormat,
  type AnimationPreset,
  renderAnimationFrames,
} from "qrdx";
import type { QRProps } from "qrdx/types";
import React from "react";
import { toggleTileClass } from "@/components/editor/control-sections/toggle-tile";

export const ANIMATION_FORMATS: {
  id: AnimationExportFormat;
  label: string;
}[] = [
  { id: "gif", label: "GIF" },
  { id: "webm", label: "WebM" },
  { id: "mp4", label: "MP4" },
  { id: "lottie", label: "Lottie" },
];

export function animationFilename(
  preset: AnimationPreset,
  format: AnimationExportFormat,
): string {
  const extension = format === "lottie" ? "json" : format;
  return `qr-code-${preset}.${extension}`;
}

export function AnimationPreview({
  props,
  preset,
}: {
  props: QRProps;
  preset: AnimationPreset;
}) {
  const t = useTranslations("editor.actionBar.downloadDialog.animation");
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    let frameId = 0;
    setFailed(false);
    renderAnimationFrames(props, {
      preset,
      size: 220,
      fps: 10,
      durationMs: 1600,
    })
      .then((rendered) => {
        if (cancelled) return;
        const canvas = canvasRef.current;
        const context = canvas?.getContext("2d");
        if (!(canvas && context)) return;
        canvas.width = rendered.width;
        canvas.height = rendered.height;
        const started = performance.now();
        const tick = (now: number) => {
          if (cancelled) return;
          const elapsed = (now - started) / 1000;
          const index =
            Math.floor(elapsed * rendered.fps) % rendered.frames.length;
          const frame = rendered.frames[index];
          if (frame) {
            const image = context.createImageData(frame.width, frame.height);
            image.data.set(frame.data);
            context.putImageData(image, 0, 0);
          }
          frameId = requestAnimationFrame(tick);
        };
        frameId = requestAnimationFrame(tick);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
    };
  }, [props, preset]);

  if (failed) {
    return (
      <p className="text-muted-foreground px-4 text-center text-xs">
        {t("previewFailed")}
      </p>
    );
  }

  return (
    <canvas aria-hidden className="max-h-full max-w-full" ref={canvasRef} />
  );
}

export function AnimationOptions({
  preset,
  format,
  onPresetChange,
  onFormatChange,
}: {
  preset: AnimationPreset;
  format: AnimationExportFormat;
  onPresetChange: (preset: AnimationPreset) => void;
  onFormatChange: (format: AnimationExportFormat) => void;
}) {
  const t = useTranslations("editor.actionBar.downloadDialog.animation");
  const sectionLabel = "text-muted-foreground mb-2.5 block text-xs font-medium";

  return (
    <div className="space-y-6">
      <section>
        <Label className={sectionLabel} id="dl-animation-preset">
          {t("preset")}
        </Label>
        <ToggleGroup
          aria-labelledby="dl-animation-preset"
          className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2"
          onValueChange={(next) => {
            if (next) onPresetChange(next as AnimationPreset);
          }}
          spacing={2}
          type="single"
          value={preset}
        >
          {ANIMATION_PRESETS.map((id) => (
            <ToggleGroupItem
              className={cn(
                toggleTileClass,
                "h-auto min-w-0 justify-start whitespace-normal px-3 py-2",
              )}
              key={id}
              value={id}
            >
              <span className="min-w-0 text-start whitespace-normal">
                <span className="block text-sm">{t(`presets.${id}`)}</span>
                <span className="text-muted-foreground block text-xs leading-snug">
                  {t(`presetHints.${id}`)}
                </span>
              </span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </section>
      <section>
        <Label className={sectionLabel} id="dl-animation-format">
          {t("format")}
        </Label>
        <ToggleGroup
          aria-labelledby="dl-animation-format"
          className="grid w-full grid-cols-4"
          onValueChange={(next) => {
            if (next) onFormatChange(next as AnimationExportFormat);
          }}
          spacing={2}
          type="single"
          value={format}
        >
          {ANIMATION_FORMATS.map((item) => (
            <ToggleGroupItem
              className={cn(toggleTileClass, "h-10")}
              key={item.id}
              value={item.id}
            >
              {item.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p className="text-muted-foreground mt-2 text-xs">
          {t(`formatHints.${format}`)}
        </p>
      </section>
      <p className="text-muted-foreground text-xs">{t("scanSafe")}</p>
    </div>
  );
}
