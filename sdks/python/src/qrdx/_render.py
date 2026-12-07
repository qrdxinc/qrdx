"""The code as SVG: ``createQRCodeTree`` in ``utils.tsx``, for the T1 props.

The design reaching here is validated and holds T1 props only
(``_design.py``), in the engine's camelCase shape.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any

from ._body import data_modules
from ._color import get_solid_color, is_gradient, normalize_color_config, split_alpha
from ._dots import corner_dot
from ._eyes import corner_square_path
from ._js import fmt, hash_string, json_stringify, number
from ._logo import (
    Box,
    cap_image_settings,
    encode_symbol,
    image_box,
    level_of,
    modules_of,
    render_logo,
    resolve_error_level,
)
from ._shapes import compact
from ._svg import AttrValue, Node, el, render

DEFAULT_SIZE = 128
DEFAULT_LEVEL = "Q"
DEFAULT_BGCOLOR = "#FFFFFF"
DEFAULT_FGCOLOR = "#000000"
DEFAULT_MARGIN = 0
BG_RADIUS_MAX = 0.5
BG_RADIUS_QUIET_RATIO = 2

WITHDRAWN_BODY_PATTERNS = {
    "x": "plus",
    "pebble": "rounded",
    "flower": "circle",
    "beads": "circle",
    "bubble": "circle",
    "chain": "circle",
    "petal": "leaf",
    "drop": "rounded",
    "squircle": "rounded",
}
WITHDRAWN_CORNER_EYE_PATTERNS = {
    "pebble": "squircle",
    "tag": "rounded",
    "crest": "shield",
    "doodle": "squircle",
    "stamp": "notch",
}
WITHDRAWN_CORNER_EYE_DOT_PATTERNS = {"bevel": "square", "notch": "square"}

EYES = (
    ("topLeft", "top-left", "0-0"),
    ("topRight", "top-right", "1-0"),
    ("bottomLeft", "bottom-left", "0-1"),
)

Design = dict[str, Any]
Fill = tuple[tuple[str, AttrValue], ...]
Def = tuple[str, Node]


@dataclass(frozen=True)
class Drawing:
    svg: str
    version: int
    level: str
    mask: int
    matrix: list[list[bool]]


def _withdrawn(table: dict[str, str], value: str) -> str:
    return table.get(value, value)


def _gradient_id(prefix: str, seed: list[Any]) -> str:
    return f"{prefix}-{hash_string(json_stringify(seed))}"


def _stops(stops: list[dict[str, Any]]) -> list[Node]:
    out: list[Node] = []
    for stop in stops:
        color, opacity = split_alpha(stop["color"])
        out.append(
            el(
                "stop",
                ("offset", f"{number(stop['offset'])}%"),
                ("stop-color", color),
                ("stop-opacity", opacity),
            )
        )
    return out


def _linear(
    gradient_id: str, gradient: dict[str, Any], x1: float, y1: float, x2: float, y2: float
) -> Node:
    return el(
        "linearGradient",
        ("gradientUnits", "userSpaceOnUse"),
        ("id", gradient_id),
        ("x1", fmt(x1)),
        ("x2", fmt(x2)),
        ("y1", fmt(y1)),
        ("y2", fmt(y2)),
        children=_stops(gradient["stops"]),
    )


def _radial(gradient_id: str, gradient: dict[str, Any], cx: float, cy: float, r: float) -> Node:
    return el(
        "radialGradient",
        ("cx", fmt(cx)),
        ("cy", fmt(cy)),
        ("fx", fmt(cx)),
        ("fy", fmt(cy)),
        ("gradientUnits", "userSpaceOnUse"),
        ("id", gradient_id),
        ("r", fmt(r)),
        children=_stops(gradient["stops"]),
    )


def _along(angle: float, cx: float, cy: float, extent: float) -> tuple[float, float, float, float]:
    radians = (angle * math.pi) / 180
    length = math.sqrt(extent * extent + extent * extent) / 2
    return (
        cx - length * math.cos(radians),
        cy - length * math.sin(radians),
        cx + length * math.cos(radians),
        cy + length * math.sin(radians),
    )


def _gradient_def(paint: dict[str, Any], size: float, prefix: str) -> Def | None:
    """``generateGradientDef``: a gradient laid over the whole code."""
    kind = paint.get("type")
    if kind not in ("linear", "radial"):
        return None
    gradient_id = _gradient_id(prefix, [paint, size])
    if kind == "linear":
        x1, y1, x2, y2 = _along(paint.get("angle") or 0, size / 2, size / 2, size)
        return gradient_id, _linear(gradient_id, paint, x1, y1, x2, y2)
    return gradient_id, _radial(gradient_id, paint, size / 2, size / 2, (size / 2) * 0.97)


_CORNER_ANGLE = {"top-left": 0, "top-right": 90, "bottom-left": 270}


def _corner_gradient_def(
    paint: dict[str, Any], x: float, y: float, corner_size: float, corner: str, prefix: str
) -> Def | None:
    """``generateCornerGradientDef``: a gradient laid over one eye."""
    kind = paint.get("type")
    if kind not in ("linear", "radial"):
        return None
    gradient_id = _gradient_id(prefix, [paint, x, y, corner_size, corner])
    if kind == "linear":
        angle = paint.get("angle")
        angle = 0 if angle is None else angle
        effective = _CORNER_ANGLE[corner] if angle == 0 else angle
        x1, y1, x2, y2 = _along(effective, x + corner_size / 2, y + corner_size / 2, corner_size)
        return gradient_id, _linear(gradient_id, paint, x1, y1, x2, y2)
    return gradient_id, _radial(
        gradient_id, paint, x + corner_size / 2, y + corner_size / 2, (corner_size / 2) * 0.97
    )


def _fill(color: Any, gradient_id: str | None, fallback: str) -> Fill:
    """``getFillProps``: ``fill`` and, for a see-through colour, ``fill-opacity``."""
    if gradient_id:
        return (("fill", f"url(#{gradient_id})"),)
    normalized = normalize_color_config(color, fallback)
    solid = normalized["color"] if normalized.get("type") == "solid" else fallback
    paint, opacity = split_alpha(solid)
    return (("fill", paint),) if opacity is None else (("fill", paint), ("fill-opacity", opacity))


def _clamp_bg_radius(radius: float | None, modules: int, margin: float) -> float:
    if not radius or not math.isfinite(radius) or radius <= 0 or margin <= 0:
        return 0
    limit = min(BG_RADIUS_MAX, (BG_RADIUS_QUIET_RATIO * margin) / (modules + 2 * margin))
    return min(radius, limit)


def _rotate(cx: float, cy: float) -> str:
    return compact("rotate(", 0, ",", cx, ",", cy, ")")


def draw(value: str, design: Design) -> Drawing:
    size = design.get("size", DEFAULT_SIZE)
    level = design.get("level", DEFAULT_LEVEL)
    bg_color = design.get("bgColor", DEFAULT_BGCOLOR)
    fg_color = design.get("fgColor", DEFAULT_FGCOLOR)
    eye_color = design.get("eyeColor")
    dot_color = design.get("dotColor")
    body_pattern = _withdrawn(WITHDRAWN_BODY_PATTERNS, design.get("bodyPattern", "circle"))
    eye_pattern = _withdrawn(WITHDRAWN_CORNER_EYE_PATTERNS, design.get("cornerEyePattern", "gear"))
    dot_pattern = _withdrawn(
        WITHDRAWN_CORNER_EYE_DOT_PATTERNS, design.get("cornerEyeDotPattern", "circle")
    )
    margin = design.get("margin", DEFAULT_MARGIN)
    eye_colors: dict[str, dict[str, Any]] = design.get("eyeColors") or {}
    eye_shapes: dict[str, dict[str, str]] = design.get("eyeShapes") or {}
    module_scale = design.get("moduleScale")
    auto_level = bool(design.get("autoLevel"))
    exact_level = bool(design.get("exactLevel"))
    eye_gradient = design.get("eyeGradient")
    backdrop = design.get("backdrop")

    image_settings = cap_image_settings(
        value, size, margin, level, auto_level, exact_level, design.get("imageSettings")
    )
    effective_level = resolve_error_level(
        value, size, level, margin, image_settings, auto_level, exact_level
    )
    qr = encode_symbol(value, effective_level, exact_level)
    matrix = modules_of(qr)
    cells = [row[:] for row in matrix]
    qr_size = len(cells)
    radius_share = _clamp_bg_radius(design.get("bgRadius"), qr_size, margin)
    num_cells = qr_size + margin * 2

    image: Node | None = None
    box = image_box(qr_size, size, margin, image_settings)
    if image_settings is not None and box is not None:
        if box.excavation is not None:
            ex = box.excavation
            for y in range(max(0, ex.y), min(qr_size, ex.y + ex.h)):
                for x in range(max(0, ex.x), min(qr_size, ex.x + ex.w)):
                    cells[y][x] = False
        ratio = size / num_cells
        image = render_logo(
            image_settings,
            Box((box.x + margin) * ratio, (box.y + margin) * ratio, box.w * ratio, box.h * ratio),
        )

    pixel_size = size / num_cells
    corner_size = 7 * pixel_size
    corner_dot_radius = 1.5 * pixel_size

    body = data_modules(cells, margin, pixel_size, body_pattern, module_scale)

    normalized_bg = normalize_color_config(bg_color, DEFAULT_BGCOLOR)
    normalized_fg = normalize_color_config(fg_color, DEFAULT_FGCOLOR)
    bg_def = _gradient_def(normalized_bg, size, "bg-color") if is_gradient(normalized_bg) else None
    fg_def = _gradient_def(normalized_fg, size, "fg-color") if is_gradient(normalized_fg) else None
    bg_fill = _fill(bg_color, bg_def[0] if bg_def else None, DEFAULT_BGCOLOR)
    fg_fill = _fill(fg_color, fg_def[0] if fg_def else None, DEFAULT_FGCOLOR)

    fg_solid = get_solid_color(fg_color, DEFAULT_FGCOLOR)

    def own(position: str, part: str, fallback: Any) -> Any:
        override = (eye_colors.get(position) or {}).get(part)
        return fallback if override is None else override

    def corner_def(color: Any, x: float, y: float, corner: str, prefix: str) -> Def | None:
        normalized = normalize_color_config(color, fg_solid)
        if not is_gradient(normalized):
            return None
        if eye_gradient == "code":
            same_as_dots = json_stringify(normalized) == json_stringify(normalized_fg)
            return _gradient_def(normalized, size, "fg-color" if same_as_dots else prefix)
        return _corner_gradient_def(normalized, x, y, corner_size, corner, prefix)

    origins = {
        "topLeft": (margin * pixel_size, margin * pixel_size),
        "topRight": ((qr_size - 7 + margin) * pixel_size, margin * pixel_size),
        "bottomLeft": (margin * pixel_size, (qr_size - 7 + margin) * pixel_size),
    }
    frame_defs: list[Def | None] = []
    dot_defs: list[Def | None] = []
    eye_groups: list[Node] = []
    for position, corner, ident in EYES:
        x, y = origins[position]
        outer_color = own(position, "outer", eye_color)
        inner_color = own(position, "inner", dot_color)
        frame_def = corner_def(outer_color, x, y, corner, f"corners-square-color-{ident}")
        dot_def = corner_def(inner_color, x, y, corner, f"corners-dot-color-{ident}")
        frame_defs.append(frame_def)
        dot_defs.append(dot_def)
        shapes = eye_shapes.get(position) or {}
        outer_shape = _withdrawn(WITHDRAWN_CORNER_EYE_PATTERNS, shapes.get("outer") or eye_pattern)
        inner_shape = _withdrawn(
            WITHDRAWN_CORNER_EYE_DOT_PATTERNS, shapes.get("inner") or dot_pattern
        )
        frame = el(
            "path",
            ("d", corner_square_path(x, y, corner_size, outer_shape, corner)),
            ("fill-rule", "evenodd"),
            ("transform", _rotate(x + corner_size / 2, y + corner_size / 2)),
        )
        centre = corner_dot(
            x + corner_size / 2, y + corner_size / 2, corner_dot_radius, inner_shape, corner
        )
        eye_groups.append(
            el(
                "g",
                *_fill(outer_color, frame_def[0] if frame_def else None, fg_solid),
                children=[frame],
            )
        )
        eye_groups.append(
            el(
                "g",
                *_fill(inner_color, dot_def[0] if dot_def else None, fg_solid),
                children=[centre],
            )
        )

    defs: list[Node] = []
    seen: set[str] = set()
    for item in [bg_def, fg_def, *frame_defs, *dot_defs]:
        if item is not None and item[0] not in seen:
            seen.add(item[0])
            defs.append(item[1])

    background: list[Node] = []
    if radius_share > 0:
        rounded = fmt(radius_share * size)
        if backdrop:
            color, opacity = split_alpha(backdrop)
            background.append(
                el(
                    "rect",
                    ("data-qrdx-look", "backdrop"),
                    ("fill", color),
                    ("fill-opacity", opacity),
                    ("height", size),
                    ("width", size),
                    ("x", 0),
                    ("y", 0),
                )
            )
        background.append(
            el(
                "rect",
                *bg_fill,
                ("height", size),
                ("rx", rounded),
                ("ry", rounded),
                ("width", size),
                ("x", 0),
                ("y", 0),
            )
        )
    else:
        background.append(
            el("rect", *bg_fill, ("height", size), ("width", size), ("x", 0), ("y", 0))
        )

    root = el(
        "svg",
        ("height", size),
        ("viewBox", f"0 0 {number(size)} {number(size)}"),
        ("width", size),
        ("xmlns", "http://www.w3.org/2000/svg"),
        children=[
            el("defs", children=defs),
            *background,
            el("g", *fg_fill, children=body),
            # Frame then centre, for each eye in turn
            eye_groups[0],
            eye_groups[1],
            eye_groups[2],
            eye_groups[3],
            eye_groups[4],
            eye_groups[5],
            image,
        ],
    )
    return Drawing(render(root), qr.get_version(), level_of(qr), qr.get_mask(), matrix)
