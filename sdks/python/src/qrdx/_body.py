"""The data modules: ``generateDataCircles`` in ``utils.tsx`` and ``body-patterns.tsx``."""

from __future__ import annotations

import math
from collections.abc import Callable
from dataclasses import dataclass

from ._js import SCALE_DECIMALS, fmt, hash2
from ._js import fmt as f
from ._shapes import (
    PIXEL_STEP,
    Point,
    circle_path,
    compact,
    heart_path,
    pixel_tile_path,
    polygon_path,
    regular_polygon,
    rotate_points,
    rounded_rect_path,
    star_points,
    stitch_path,
)
from ._svg import Node, el

Modules = list[list[bool]]

SHAPED_BODY_PATTERNS = (
    "horizontal-line",
    "liquid",
    "liquid-horizontal",
    "liquid-vertical",
    "classy",
    "classy-rounded",
    "leaf",
    "plus",
    "hexagon",
    "star",
    "heart",
    "random-dots",
    "mosaic",
    "octagon",
    "stitch",
    "pixel",
)

MODULE_SCALE_MIN = 0.5
MODULE_SCALE_MAX = 1.0

MODULE_SCALE_FLOOR = {
    "circle": 0.95,
    "circle-large": 0.85,
    "square": 0.75,
    "diamond": 0.95,
    "pacman": 0.9,
    "rounded": 0.75,
    "vertical-line": 0.8,
    "liquid": 0.75,
    "liquid-horizontal": 0.85,
    "liquid-vertical": 0.85,
    "classy": 0.7,
    "classy-rounded": 0.7,
    "leaf": 0.75,
    "plus": 0.8,
    "hexagon": 0.75,
    "star": 0.85,
    "heart": 0.85,
    "random-dots": 0.85,
    "mosaic": 0.8,
    "octagon": 0.8,
    "stitch": 0.65,
    "pixel": 0.9,
}

# Radius factor of circle-mixed's smallest dots (x 0.45 modules)
CIRCLE_MIXED_SMALL = 0.9


def clamp_module_scale(scale: float | None, pattern: str | None = None) -> float:
    if scale is None or not math.isfinite(scale):
        return 1
    floor = MODULE_SCALE_FLOOR.get(pattern, 1) if pattern else MODULE_SCALE_MIN
    return min(MODULE_SCALE_MAX, max(MODULE_SCALE_MIN, floor, scale))


def _is_finder(x: int, y: int, size: int) -> bool:
    return (x < 7 and y < 7) or (x >= size - 7 and y < 7) or (x < 7 and y >= size - 7)


def _alignment_positions(version: int, size: int) -> list[int]:
    if version == 1:
        return []
    count = version // 7 + 2
    step = 26 if version == 32 else math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2
    result = [6]
    pos = size - 7
    while len(result) < count:
        result.insert(1, pos)
        pos -= step
    return result


def alignment_mask(size: int) -> Callable[[int, int], bool]:
    """True for modules inside an alignment pattern (5x5, off the finders)."""
    version = (size - 17) / 4
    positions = _alignment_positions(int(version), size) if version.is_integer() else []
    last = len(positions) - 1
    centers: list[tuple[int, int]] = []
    for i, cx in enumerate(positions):
        for j, cy in enumerate(positions):
            if not ((i == 0 and j == 0) or (i == 0 and j == last) or (i == last and j == 0)):
                centers.append((cx, cy))
    return lambda x, y: any(abs(x - ax) <= 2 and abs(y - ay) <= 2 for ax, ay in centers)


@dataclass(frozen=True)
class _Connected:
    horizontal: bool
    vertical: bool
    thickness: float
    radius: Callable[[int], float]
    fillets: bool


_CONNECTED = {
    "liquid": _Connected(True, True, 1, lambda _c: 1, True),
    "liquid-horizontal": _Connected(True, False, 0.86, lambda _c: 1, False),
    "liquid-vertical": _Connected(False, True, 0.86, lambda _c: 1, False),
    "classy": _Connected(True, True, 1, lambda c: 1 if c in (0, 2) else 0, False),
    "classy-rounded": _Connected(True, True, 1, lambda c: 1 if c in (0, 2) else 0.4, False),
    "pixel": _Connected(True, True, 1, lambda _c: 0, False),
}


def _module_shape(pattern: str, cx: float, cy: float, unit: float, x: int, y: int) -> str:
    if pattern == "horizontal-line":
        h = unit * 0.43
        return rounded_rect_path(cx - unit / 2, cy - h, unit, 2 * h)
    if pattern == "leaf":
        h = unit * 0.5
        return rounded_rect_path(
            cx - h, cy - h, 2 * h, 2 * h, (unit * 0.4, unit * 0.05, unit * 0.4, unit * 0.05)
        )
    if pattern == "plus":
        a = unit * 0.22
        ln = unit * 0.5
        return polygon_path(
            [
                (cx - a, cy - ln),
                (cx + a, cy - ln),
                (cx + a, cy - a),
                (cx + ln, cy - a),
                (cx + ln, cy + a),
                (cx + a, cy + a),
                (cx + a, cy + ln),
                (cx - a, cy + ln),
                (cx - a, cy + a),
                (cx - ln, cy + a),
                (cx - ln, cy - a),
                (cx - a, cy - a),
            ]
        )
    if pattern == "hexagon":
        return polygon_path(regular_polygon(cx, cy, unit * 0.54, 6))
    if pattern == "star":
        return polygon_path(star_points(cx, cy + unit * 0.04, unit * 0.62, unit * 0.34))
    if pattern == "heart":
        return heart_path(cx, cy + unit * 0.02, unit * 1.08)
    if pattern == "random-dots":
        return circle_path(cx, cy, unit * (0.38 + 0.15 * hash2(x, y)))
    if pattern == "mosaic":
        h = (unit * (0.8 + 0.14 * hash2(x, y, 1))) / 2
        corners: list[Point] = [
            (cx - h, cy - h),
            (cx + h, cy - h),
            (cx + h, cy + h),
            (cx - h, cy + h),
        ]
        return polygon_path(rotate_points(corners, cx, cy, (hash2(x, y, 2) - 0.5) * 16))
    if pattern == "octagon":
        return polygon_path(regular_polygon(cx, cy, (unit * 0.48) / math.cos(math.pi / 8), 8, 22.5))
    if pattern == "stitch":
        return stitch_path(cx, cy, unit)
    return circle_path(cx, cy, unit * 0.45)


def _shaped_body_paths(
    modules: Modules, margin: float, cell: float, pattern: str, scale_in: float | None
) -> tuple[list[str], list[str]]:
    scale = clamp_module_scale(scale_in, pattern)
    size = len(modules)
    is_alignment = alignment_mask(size)

    def dark(x: int, y: int) -> bool:
        return 0 <= x < size and 0 <= y < size and modules[y][x] and not _is_finder(x, y, size)

    def center_of(v: int) -> float:
        return (v + 0.5 + margin) * cell

    solid: list[str] = []
    shapes: list[str] = []
    style = _CONNECTED.get(pattern)

    for y in range(size):
        for x in range(size):
            if not dark(x, y):
                continue
            cx = center_of(x)
            cy = center_of(y)
            if is_alignment(x, y):
                side = cell
                solid.append(
                    f"M{fmt(cx - side / 2)} {fmt(cy - side / 2)}h{fmt(side)}v{fmt(side)}h{fmt(-side)}z"
                )
                continue
            if style is None:
                shapes.append(_module_shape(pattern, cx, cy, cell * scale, x, y))
                continue
            h = (cell * style.thickness * scale) / 2
            east = style.horizontal and dark(x + 1, y)
            west = style.horizontal and dark(x - 1, y)
            north = style.vertical and dark(x, y - 1)
            south = style.vertical and dark(x, y + 1)
            exposed = (
                not (north or west),
                not (north or east),
                not (south or east),
                not (south or west),
            )
            if pattern == "pixel":
                shapes.append(
                    pixel_tile_path(cx - h, cy - h, 2 * h, exposed, cell * scale * PIXEL_STEP)
                )
            else:
                tl, tr, br, bl = (
                    h * style.radius(corner) if is_open else 0
                    for corner, is_open in enumerate(exposed)
                )
                shapes.append(rounded_rect_path(cx - h, cy - h, 2 * h, 2 * h, (tl, tr, br, bl)))
            if 2 * h < cell:
                if east:
                    shapes.append(rounded_rect_path(cx, cy - h, cell, 2 * h))
                if south:
                    shapes.append(rounded_rect_path(cx - h, cy, 2 * h, cell))

    if style is not None and style.fillets and scale == 1:
        r = cell * 0.3
        for y in range(size):
            for x in range(size):
                if dark(x, y) or _is_finder(x, y, size):
                    continue
                x0 = center_of(x) - cell / 2
                y0 = center_of(y) - cell / 2
                x1 = x0 + cell
                y1 = y0 + cell
                corners = (
                    (
                        (x - 1, y),
                        (x, y - 1),
                        (x - 1, y - 1),
                        f"M{f(x0)} {f(y0)}h{f(r)}A{f(r)} {f(r)} 0 0 0 {f(x0)} {f(y0 + r)}Z",
                    ),
                    (
                        (x + 1, y),
                        (x, y - 1),
                        (x + 1, y - 1),
                        f"M{f(x1)} {f(y0)}v{f(r)}A{f(r)} {f(r)} 0 0 0 {f(x1 - r)} {f(y0)}Z",
                    ),
                    (
                        (x + 1, y),
                        (x, y + 1),
                        (x + 1, y + 1),
                        f"M{f(x1)} {f(y1)}h{f(-r)}A{f(r)} {f(r)} 0 0 0 {f(x1)} {f(y1 - r)}Z",
                    ),
                    (
                        (x - 1, y),
                        (x, y + 1),
                        (x - 1, y + 1),
                        f"M{f(x0)} {f(y1)}v{f(-r)}A{f(r)} {f(r)} 0 0 0 {f(x0 + r)} {f(y1)}Z",
                    ),
                )
                for side, end, diagonal, whole in corners:
                    if dark(*side) and dark(*end) and dark(*diagonal):
                        shapes.append(whole)
    return shapes, solid


def _rotate(angle: float, cx: float, cy: float) -> str:
    return compact("rotate(", angle, ",", cx, ",", cy, ")")


def data_modules(
    modules: Modules, margin: float, pixel_size: float, pattern: str, scale_in: float | None
) -> list[Node]:
    """The body's elements (``generateDataCircles``), without finders."""
    if pattern in SHAPED_BODY_PATTERNS:
        shapes, solid = _shaped_body_paths(modules, margin, pixel_size, pattern, scale_in)
        out: list[Node] = []
        if shapes:
            out.append(el("path", ("d", "".join(shapes))))
        if solid:
            out.append(el("path", ("d", "".join(solid))))
        return out

    scale = clamp_module_scale(scale_in, pattern)
    shapes_out: list[Node] = []
    qr_size = len(modules)
    radius = pixel_size * 0.45
    is_alignment = alignment_mask(qr_size)

    for y, row in enumerate(modules):
        for x, cell in enumerate(row):
            if not cell or _is_finder(x, y, qr_size):
                continue
            cx = (x + 0.5 + margin) * pixel_size
            cy = (y + 0.5 + margin) * pixel_size
            if is_alignment(x, y):
                shapes_out.append(
                    el(
                        "rect",
                        ("height", fmt(pixel_size)),
                        ("width", fmt(pixel_size)),
                        ("x", fmt(cx - pixel_size / 2)),
                        ("y", fmt(cy - pixel_size / 2)),
                    )
                )
                continue
            shape = _simple_module(pattern, x, y, cx, cy, pixel_size, radius)
            if scale != 1:
                transform = f"translate({f(cx)},{f(cy)}) scale({f(scale, SCALE_DECIMALS)}) translate({f(-cx)},{f(-cy)})"
                shape = el("g", ("transform", transform), children=[shape])
            shapes_out.append(shape)
    return shapes_out


def _circle(cx: float, cy: float, r: float) -> Node:
    return el(
        "circle", ("cx", fmt(cx)), ("cy", fmt(cy)), ("r", fmt(r)), ("transform", _rotate(0, cx, cy))
    )


def _simple_module(
    pattern: str, x: int, y: int, cx: float, cy: float, pixel_size: float, radius: float
) -> Node:
    if pattern == "circle-large":
        return _circle(cx, cy, pixel_size * 0.5)
    if pattern in ("small-square", "diamond"):
        half = pixel_size * 0.357_143
        side = pixel_size * 0.714_286
        return el(
            "path",
            (
                "d",
                compact("M ", cx - half, " ", cy - half, "v ", side, "h ", side, "v -", side, "z"),
            ),
            ("transform", _rotate(45 if pattern == "diamond" else 0, cx, cy)),
        )
    if pattern == "circle-mixed":
        factor = CIRCLE_MIXED_SMALL if (x + y) % 3 == 0 else 1 if (x + y) % 2 == 0 else 1.25
        return _circle(cx, cy, radius * factor)
    if pattern == "pacman":
        half_width = pixel_size * 0.5
        half_height = pixel_size * 0.357_143
        side = pixel_size * 0.714_286
        d = (
            f"M {f(cx - half_width)} {f(cy - half_height)}v {f(side)}h {f(half_width)}"
            f"a {f(half_width * 0.5)} {f(half_width * 0.5)}, 0, 0, 0, 0 -{f(side)}h -{f(half_width)}v -{f(side)}z"
        )
        return el("path", ("d", d), ("transform", _rotate(0 if (x + y) % 2 == 0 else 90, cx, cy)))
    if pattern == "rounded":
        half = pixel_size * 0.5
        corner = pixel_size * 0.2
        return el(
            "rect",
            ("height", fmt(pixel_size)),
            ("rx", fmt(corner)),
            ("ry", fmt(corner)),
            ("transform", _rotate(0, cx, cy)),
            ("width", fmt(pixel_size)),
            ("x", fmt(cx - half)),
            ("y", fmt(cy - half)),
        )
    if pattern == "square":
        half = pixel_size * 0.5
        return el(
            "rect",
            ("height", fmt(pixel_size)),
            ("transform", _rotate(0, cx, cy)),
            ("width", fmt(pixel_size)),
            ("x", fmt(cx - half)),
            ("y", fmt(cy - half)),
        )
    if pattern == "vertical-line":
        line_height = pixel_size * 0.714_286
        d = (
            f"M {f(cx - pixel_size * 0.5)} {f(cy - line_height * 0.5)}v {f(line_height)}"
            f"h {f(pixel_size)}v -{f(line_height)}z"
        )
        return el("path", ("d", d), ("transform", _rotate(90, cx, cy)))
    return _circle(cx, cy, radius)
