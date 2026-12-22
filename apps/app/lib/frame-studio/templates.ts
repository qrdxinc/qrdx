// Frame Studio starting geometries. Each one is a QRdx frame spec the
// engine already draws: rounded, badge, ticket, speech bubble, phone mockup.
// CTA position, colors, type and icons are applied afterwards (customize.ts).

import type { FrameSpec, FrameSpecShape } from "qrdx";
import { FRAME_STUDIO_KIND, FRAME_STUDIO_VERSION, roundSpec } from "./spec";

export const FRAME_STUDIO_GEOMETRIES = [
  "rounded",
  "badge",
  "ticket",
  "speech-bubble",
  "phone-mockup",
] as const;

export type FrameStudioGeometry = (typeof FRAME_STUDIO_GEOMETRIES)[number];
export type CtaPosition = "top" | "bottom";

const QR = 1000;
const PAD = 80;
const INSET = 120;
const BAND = 200;
const SIDE = 1240;

interface Layout {
  width: number;
  height: number;
  qrX: number;
  qrY: number;
  ctaY: number;
  ctaH: number;
}

function layoutOf(
  position: CtaPosition,
  extraTop = 0,
  extraBottom = 0,
): Layout {
  const topBand = position === "top" ? BAND : 0;
  const bottomBand = position === "bottom" ? BAND : 0;
  const qrY = INSET + extraTop + topBand;
  const height = qrY + QR + INSET + extraBottom + bottomBand;
  // Keep the CTA row and its letters off the quiet zone (padding).
  const ctaY = position === "top" ? extraTop + 16 : qrY + QR + PAD + 16;
  return {
    width: SIDE,
    height: roundSpec(height),
    qrX: INSET,
    qrY: roundSpec(qrY),
    ctaY: roundSpec(ctaY),
    ctaH: 140,
  };
}

function plate(layout: Layout): FrameSpec["qr"] {
  return {
    x: layout.qrX,
    y: layout.qrY,
    size: QR,
    padding: PAD,
    radius: 20,
  };
}

function ctaLabel(layout: Layout, text: string): FrameSpec["labels"][number] {
  return {
    type: "text",
    id: "cta",
    slot: "primary",
    text,
    color: "text",
    box: {
      x: layout.qrX,
      y: layout.ctaY,
      width: QR,
      height: layout.ctaH,
    },
  };
}

function card(
  layout: Layout,
  shapes: FrameSpecShape[],
  text: string,
  extras: Partial<FrameSpec> = {},
): FrameSpec {
  return {
    kind: FRAME_STUDIO_KIND,
    version: FRAME_STUDIO_VERSION,
    artboard: { width: layout.width, height: layout.height },
    qr: plate(layout),
    colors: { frame: "#111111", text: "#ffffff", accent: "#444444" },
    shapes,
    labels: [ctaLabel(layout, text)],
    ...extras,
  };
}

function rounded(position: CtaPosition, text: string): FrameSpec {
  const layout = layoutOf(position);
  return card(
    layout,
    [
      {
        type: "rect",
        x: 0,
        y: 0,
        width: layout.width,
        height: layout.height,
        radius: 80,
        fill: "frame",
      },
    ],
    text,
  );
}

function badge(position: CtaPosition, text: string): FrameSpec {
  const layout = layoutOf(position, 20, 20);
  const ribbonY = position === "bottom" ? layout.height - 220 : 40;
  return card(
    layout,
    [
      {
        type: "rect",
        x: 40,
        y: 40,
        width: layout.width - 80,
        height: layout.height - 80,
        radius: 48,
        fill: "frame",
      },
      {
        type: "rect",
        x: 80,
        y: ribbonY,
        width: layout.width - 160,
        height: 180,
        radius: 16,
        fill: "accent",
      },
    ],
    text,
  );
}

function ticket(position: CtaPosition, text: string): FrameSpec {
  const layout = layoutOf(position);
  const notch = position === "bottom" ? layout.height - 200 : 200;
  const path = `M40 0H${layout.width - 40}A40 40 0 0 1 ${layout.width} 40V${notch - 40}A40 40 0 0 0 ${layout.width} ${notch + 40}V${layout.height - 40}A40 40 0 0 1 ${layout.width - 40} ${layout.height}H40A40 40 0 0 1 0 ${layout.height - 40}V${notch + 40}A40 40 0 0 0 0 ${notch - 40}V40A40 40 0 0 1 40 0Z`;
  return card(
    layout,
    [
      { type: "path", d: path, fill: "frame" },
      {
        type: "line",
        x1: 80,
        y1: notch,
        x2: layout.width - 80,
        y2: notch,
        width: 8,
        dash: [24, 16],
        fill: "background",
      },
    ],
    text,
  );
}

function speech(position: CtaPosition, text: string): FrameSpec {
  const layout = layoutOf(position, 0, 40);
  const tailY =
    position === "bottom" ? layout.ctaY - 20 : layout.ctaY + layout.ctaH;
  const tip = position === "bottom" ? tailY + 50 : tailY - 50;
  return card(
    layout,
    [
      {
        type: "rect",
        x: 0,
        y: 0,
        width: layout.width,
        height: layout.height - (position === "bottom" ? 40 : 0),
        radius: 64,
        fill: "frame",
      },
      {
        type: "polygon",
        points: [
          [layout.width / 2 - 50, tailY],
          [layout.width / 2, tip],
          [layout.width / 2 + 50, tailY],
        ],
        fill: "frame",
      },
    ],
    text,
  );
}

function phone(position: CtaPosition, text: string): FrameSpec {
  const layout = layoutOf(position, 80, 80);
  return card(
    layout,
    [
      {
        type: "rect",
        x: 0,
        y: 0,
        width: layout.width,
        height: layout.height,
        radius: 140,
        fill: "frame",
      },
      {
        type: "rect",
        x: 500,
        y: 36,
        width: 240,
        height: 28,
        radius: 14,
        fill: "background",
      },
      {
        type: "rect",
        x: 470,
        y: layout.height - 64,
        width: 300,
        height: 24,
        radius: 12,
        fill: "background",
      },
    ],
    text,
  );
}

const BUILDERS: Record<
  FrameStudioGeometry,
  (position: CtaPosition, text: string) => FrameSpec
> = {
  rounded,
  badge,
  ticket,
  "speech-bubble": speech,
  "phone-mockup": phone,
};

/** A valid starting spec for `geometry` with the CTA at `position`. */
export function studioTemplate(
  geometry: FrameStudioGeometry,
  position: CtaPosition = "bottom",
  text = "Scan me",
): FrameSpec {
  return BUILDERS[geometry](position, text);
}
