"use client";

import { cn } from "@repo/design-system/lib/utils";
import { type FrameSpec, getFrameDimensions, QRCodeSVG } from "qrdx";
import { useRef } from "react";
import {
  movePlacement,
  placementOf,
  resizePlacement,
} from "@/lib/frame-studio/placement";

const PREVIEW = 360;
/** QR pixel size used only to measure the framed artwork. */
const MEASURE = 1000;

function specDelta(
  client: number,
  origin: number,
  pixels: number,
  artboard: number,
): number {
  if (pixels <= 0) return 0;
  return ((client - origin) / pixels) * artboard;
}

/**
 * Live preview with quiet-zone handles: drag the code to move it, drag the
 * corner to resize. Placement is clamped so the padding stays clear.
 *
 * `QRCodeSVG` `size` is the code, not the framed artwork, so the preview
 * sizes the code from `getFrameDimensions` and the handles use the same
 * scale.
 */
export function FrameStudioCanvas({
  spec,
  value,
  onSpec,
}: {
  spec: FrameSpec;
  value: string;
  onSpec: (spec: FrameSpec) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    kind: "move" | "resize";
    x: number;
    y: number;
  } | null>(null);
  const place = placementOf(spec);
  const frame = { style: "custom" as const, spec };
  const dims = getFrameDimensions(MEASURE, frame);
  const fit = PREVIEW / Math.max(dims.width, dims.height);
  const qrSize = MEASURE * fit;
  const unit = qrSize / spec.qr.size;

  return (
    <div
      className="relative mx-auto max-w-full overflow-hidden bg-muted/40"
      ref={box}
      style={{
        width: dims.width * fit,
        height: dims.height * fit,
      }}
    >
      <QRCodeSVG
        bgColor="#ffffff"
        fgColor="#000000"
        frame={frame}
        size={qrSize}
        value={value}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute border border-dashed border-emerald-600/80"
        style={{
          left: (place.x - place.padding) * unit,
          top: (place.y - place.padding) * unit,
          width: (place.size + place.padding * 2) * unit,
          height: (place.size + place.padding * 2) * unit,
        }}
      />
      <button
        aria-label="Move QR code"
        className={cn(
          "absolute cursor-move border-2 border-emerald-600 bg-emerald-500/10",
        )}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { kind: "move", x: event.clientX, y: event.clientY };
        }}
        onPointerMove={(event) => {
          if (drag.current?.kind !== "move" || !box.current) return;
          const rect = box.current.getBoundingClientRect();
          const dx =
            specDelta(
              event.clientX,
              rect.left,
              rect.width,
              spec.artboard.width,
            ) -
            specDelta(
              drag.current.x,
              rect.left,
              rect.width,
              spec.artboard.width,
            );
          const dy =
            specDelta(
              event.clientY,
              rect.top,
              rect.height,
              spec.artboard.height,
            ) -
            specDelta(
              drag.current.y,
              rect.top,
              rect.height,
              spec.artboard.height,
            );
          drag.current = { kind: "move", x: event.clientX, y: event.clientY };
          onSpec(movePlacement(spec, dx, dy));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        style={{
          left: place.x * unit,
          top: place.y * unit,
          width: place.size * unit,
          height: place.size * unit,
        }}
        type="button"
      />
      <button
        aria-label="Resize QR code"
        className="absolute size-3 cursor-nwse-resize rounded-sm bg-emerald-600"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { kind: "resize", x: event.clientX, y: event.clientY };
        }}
        onPointerMove={(event) => {
          if (drag.current?.kind !== "resize") return;
          const dx = (event.clientX - drag.current.x) / unit;
          drag.current = {
            kind: "resize",
            x: event.clientX,
            y: event.clientY,
          };
          onSpec(resizePlacement(spec, place.size + dx));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        style={{
          left: (place.x + place.size) * unit - 6,
          top: (place.y + place.size) * unit - 6,
        }}
        type="button"
      />
    </div>
  );
}
