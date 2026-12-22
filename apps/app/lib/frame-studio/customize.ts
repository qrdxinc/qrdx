// Apply Frame Studio controls to a spec: CTA text and position, type,
// icon badge, and multi-stop colors. Geometry templates rebuild from
// scratch; an uploaded spec keeps its shapes and only these fields change.

import {
  FRAME_SPEC_LIMITS,
  type FrameSpec,
  type FrameSpecIcon,
  type FrameSpecPaint,
  type FrameSpecShape,
} from "qrdx";
import { cleanCta, cloneSpec, isValidSpec, roundSpec } from "./spec";
import {
  type CtaPosition,
  type FrameStudioGeometry,
  studioTemplate,
} from "./templates";

export type FrameFont = "sans" | "serif" | "mono";
export type FrameWeight = "bold" | "regular";

export interface StudioLook {
  geometry: FrameStudioGeometry;
  position: CtaPosition;
  text: string;
  frame: string;
  textColor: string;
  accent: string;
  gradient: boolean;
  font: FrameFont;
  weight: FrameWeight;
  icon: FrameSpecIcon | "none";
}

export const DEFAULT_LOOK: StudioLook = {
  geometry: "rounded",
  position: "bottom",
  text: "Scan me",
  frame: "#111111",
  textColor: "#ffffff",
  accent: "#737373",
  gradient: false,
  font: "sans",
  weight: "bold",
  icon: "none",
};

function paintOf(look: StudioLook): FrameSpecPaint {
  if (!look.gradient) return "frame";
  return {
    gradient: {
      from: "frame",
      to: "accent",
      direction: "vertical",
      steps: 16,
    },
  };
}

function paintShape(
  shape: FrameSpecShape,
  fill: FrameSpecPaint,
): FrameSpecShape {
  if (shape.type === "line") return shape;
  if (shape.fill === "background") return shape;
  if (shape.fill === "accent") return shape;
  return { ...shape, fill };
}

function withoutIcons(shapes: FrameSpecShape[]): FrameSpecShape[] {
  return shapes.filter((shape) => shape.type !== "icon");
}

function iconShape(
  spec: FrameSpec,
  icon: FrameSpecIcon,
): FrameSpecShape | null {
  const label = spec.labels.find((item) => item.slot === "primary");
  if (!label) return null;
  if (label.type !== "text") return null;
  const size = roundSpec(Math.min(72, label.box.height * 0.45));
  return {
    type: "icon",
    icon,
    x: roundSpec(label.box.x),
    y: roundSpec(label.box.y + (label.box.height - size) / 2),
    size,
    fill: "text",
  };
}

function applyLabels(spec: FrameSpec, look: StudioLook): FrameSpec {
  const text = cleanCta(look.text) || "Scan me";
  return {
    ...spec,
    labels: spec.labels.map((label) =>
      label.slot === "primary"
        ? {
            ...label,
            text,
            weight: look.weight,
            ...(look.font === "sans" ? {} : { font: look.font }),
          }
        : {
            ...label,
            weight: look.weight,
            ...(look.font === "sans" ? {} : { font: look.font }),
          },
    ),
  };
}

/**
 * An uploaded SVG becomes a spec with no labels. Add a primary CTA so the
 * studio's text, position and icon controls still apply.
 */
export function ensureCtaLabel(
  spec: FrameSpec,
  position: CtaPosition,
  text: string,
): FrameSpec {
  if (spec.labels.some((label) => label.slot === "primary")) return spec;
  const copy = cloneSpec(spec);
  const pad = copy.qr.padding ?? copy.qr.size * FRAME_SPEC_LIMITS.minPadding;
  const height = roundSpec(Math.min(140, Math.max(48, copy.qr.size * 0.14)));
  const gap = 16;
  const below = roundSpec(copy.qr.y + copy.qr.size + pad + gap);
  const above = roundSpec(copy.qr.y - pad - height - gap);
  let y = position === "top" && above >= 8 ? above : below;
  if (y + height + 8 > copy.artboard.height) {
    copy.artboard.height = roundSpec(y + height + 16);
  }
  y = roundSpec(Math.max(8, y));
  copy.labels = [
    ...copy.labels,
    {
      type: "text",
      id: "cta",
      slot: "primary",
      text: cleanCta(text) || "Scan me",
      color: "text",
      box: {
        x: copy.qr.x,
        y,
        width: copy.qr.size,
        height,
      },
    },
  ];
  if (!copy.colors.text) copy.colors.text = "#ffffff";
  return isValidSpec(copy) ? copy : spec;
}

/** Rebuild a template spec from the studio look. */
export function specFromLook(look: StudioLook): FrameSpec {
  const base = studioTemplate(look.geometry, look.position, look.text);
  return applyLook(base, look);
}

/**
 * Paint colors, type, CTA text and an optional icon onto `spec`. Used for
 * templates and for an uploaded SVG frame.
 */
export function applyLook(spec: FrameSpec, look: StudioLook): FrameSpec {
  const copy = cloneSpec(ensureCtaLabel(spec, look.position, look.text));
  copy.colors = {
    frame: look.frame,
    text: look.textColor,
    accent: look.accent,
  };
  const fill = paintOf(look);
  copy.shapes = withoutIcons(copy.shapes).map((shape) =>
    paintShape(shape, fill),
  );
  const labeled = applyLabels(copy, look);
  if (look.icon === "none") return labeled;
  const badge = iconShape(labeled, look.icon);
  if (!badge) return labeled;
  if (badge.type !== "icon") return labeled;
  const withIcon = { ...labeled, shapes: [...labeled.shapes, badge] };
  const primary = withIcon.labels.find((item) => item.slot === "primary");
  if (primary && primary.type === "text") {
    primary.box.x = roundSpec(primary.box.x + badge.size + 12);
    primary.box.width = roundSpec(
      Math.max(80, primary.box.width - badge.size - 12),
    );
  }
  return withIcon;
}

/** Move an uploaded frame's CTA to the top or bottom band when it has one. */
export function withCtaPosition(
  spec: FrameSpec,
  position: CtaPosition,
): FrameSpec {
  const copy = cloneSpec(spec);
  const label = copy.labels.find((item) => item.slot === "primary");
  if (!label) return copy;
  if (label.type !== "text") return copy;
  const pad = copy.qr.padding ?? copy.qr.size * 0.08;
  const height = label.box.height;
  if (position === "top") {
    label.box.y = roundSpec(Math.max(8, copy.qr.y - pad - height - 16));
  } else {
    label.box.y = roundSpec(copy.qr.y + copy.qr.size + pad + 16);
  }
  const bottom = label.box.y + height + 16;
  if (bottom > copy.artboard.height) {
    copy.artboard.height = roundSpec(bottom);
  }
  return copy;
}
