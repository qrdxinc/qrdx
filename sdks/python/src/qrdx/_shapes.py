"""Geometry primitives: ``shapes.ts`` and ``texture-patterns.ts``.

Every shape is plain path data with absolute coordinates, written through
``fmt`` exactly as the engine writes it.
"""

from __future__ import annotations

import math
from collections.abc import Sequence

from ._js import fmt

Point = tuple[float, float]
Radii = tuple[float, float, float, float]


def compact(*parts: str | float) -> str:
    """The engine's ``compact`` template tag: numbers through ``fmt``, strings as they are."""
    return "".join(part if isinstance(part, str) else fmt(part) for part in parts)


def polygon_path(points: Sequence[Point]) -> str:
    if not points:
        return ""
    first, *rest = points
    return (
        f"M{fmt(first[0])} {fmt(first[1])}" + "".join(f"L{fmt(x)} {fmt(y)}" for x, y in rest) + "Z"
    )


def circle_path(cx: float, cy: float, r: float) -> str:
    return (
        f"M{fmt(cx - r)} {fmt(cy)}A{fmt(r)} {fmt(r)} 0 1 1 {fmt(cx + r)} {fmt(cy)}"
        f"A{fmt(r)} {fmt(r)} 0 1 1 {fmt(cx - r)} {fmt(cy)}Z"
    )


def rounded_rect_path(
    x: float, y: float, width: float, height: float, radii: Radii | float = 0
) -> str:
    limit = min(width, height) / 2
    values = (radii, radii, radii, radii) if isinstance(radii, (int, float)) else radii
    tl, tr, br, bl = (max(0, min(r, limit)) for r in values)

    def arc(r: float, to_x: float, to_y: float) -> str:
        return f"A{fmt(r)} {fmt(r)} 0 0 1 {fmt(to_x)} {fmt(to_y)}" if r > 0 else ""

    return (
        f"M{fmt(x + tl)} {fmt(y)}"
        f"H{fmt(x + width - tr)}{arc(tr, x + width, y + tr)}"
        f"V{fmt(y + height - br)}{arc(br, x + width - br, y + height)}"
        f"H{fmt(x + bl)}{arc(bl, x, y + height - bl)}"
        f"V{fmt(y + tl)}{arc(tl, x + tl, y)}Z"
    )


def octagon_points(x: float, y: float, size: float, cut: float) -> list[Point]:
    return [
        (x + cut, y),
        (x + size - cut, y),
        (x + size, y + cut),
        (x + size, y + size - cut),
        (x + size - cut, y + size),
        (x + cut, y + size),
        (x, y + size - cut),
        (x, y + cut),
    ]


def regular_polygon(
    cx: float, cy: float, radius: float, sides: int, rotation: float = -90
) -> list[Point]:
    points: list[Point] = []
    for i in range(sides):
        angle = ((rotation + (360 / sides) * i) * math.pi) / 180
        points.append((cx + radius * math.cos(angle), cy + radius * math.sin(angle)))
    return points


def star_points(cx: float, cy: float, outer: float, inner: float, points: int = 5) -> list[Point]:
    out: list[Point] = []
    for i in range(points * 2):
        radius = outer if i % 2 == 0 else inner
        angle = -math.pi / 2 + (math.pi / points) * i
        out.append((cx + radius * math.cos(angle), cy + radius * math.sin(angle)))
    return out


def _sign(value: float) -> float:
    return 0.0 if value == 0 else math.copysign(1.0, value)


def superellipse_points(
    cx: float, cy: float, a: float, b: float, exponent: float = 4, steps: int = 64
) -> list[Point]:
    out: list[Point] = []
    for i in range(steps):
        t = (2 * math.pi * i) / steps
        cos = math.cos(t)
        sin = math.sin(t)
        out.append(
            (
                cx + a * _sign(cos) * abs(cos) ** (2 / exponent),
                cy + b * _sign(sin) * abs(sin) ** (2 / exponent),
            )
        )
    return out


def heart_path(cx: float, cy: float, size: float) -> str:
    s = size / 2

    def p(x: float, y: float) -> str:
        return f"{fmt(cx + x * s)} {fmt(cy + y * s)}"

    return (
        f"M{p(0, -0.52)}"
        f"C{p(0.18, -0.92)} {p(0.98, -0.94)} {p(1, -0.34)}"
        f"C{p(1, 0.12)} {p(0.5, 0.48)} {p(0, 0.92)}"
        f"C{p(-0.5, 0.48)} {p(-1, 0.12)} {p(-1, -0.34)}"
        f"C{p(-0.98, -0.94)} {p(-0.18, -0.92)} {p(0, -0.52)}Z"
    )


def rotate_points(points: list[Point], cx: float, cy: float, degrees: float) -> list[Point]:
    if degrees == 0:
        return points
    angle = (degrees * math.pi) / 180
    cos = math.cos(angle)
    sin = math.sin(angle)
    return [
        (cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos)
        for x, y in points
    ]


def scooped_rect_path(x: float, y: float, width: float, height: float, scoop: float) -> str:
    s = max(0, min(scoop, min(width, height) / 2))

    def arc(to_x: float, to_y: float) -> str:
        return f"A{fmt(s)} {fmt(s)} 0 0 0 {fmt(to_x)} {fmt(to_y)}"

    return (
        f"M{fmt(x + s)} {fmt(y)}"
        f"H{fmt(x + width - s)}{arc(x + width, y + s)}"
        f"V{fmt(y + height - s)}{arc(x + width - s, y + height)}"
        f"H{fmt(x + s)}{arc(x, y + height - s)}"
        f"V{fmt(y + s)}{arc(x + s, y)}Z"
    )


def notched_rect_path(x: float, y: float, width: float, height: float, notch: float) -> str:
    n = max(0, min(notch, min(width, height) / 2))
    return polygon_path(
        [
            (x + n, y),
            (x + width - n, y),
            (x + width - n, y + n),
            (x + width, y + n),
            (x + width, y + height - n),
            (x + width - n, y + height - n),
            (x + width - n, y + height),
            (x + n, y + height),
            (x + n, y + height - n),
            (x, y + height - n),
            (x, y + n),
            (x + n, y + n),
        ]
    )


def cushion_path(x: float, y: float, size: float, radius: float, pinch: float) -> str:
    r = radius
    mid = size / 2
    pull = (mid - r) * 0.55

    def p(px: float, py: float) -> str:
        return f"{fmt(x + px)} {fmt(y + py)}"

    return (
        f"M{p(r, 0)}"
        f"C{p(r + pull, 0)} {p(mid - pull, pinch)} {p(mid, pinch)}"
        f"C{p(mid + pull, pinch)} {p(size - r - pull, 0)} {p(size - r, 0)}"
        f"A{fmt(r)} {fmt(r)} 0 0 1 {p(size, r)}"
        f"C{p(size, r + pull)} {p(size - pinch, mid - pull)} {p(size - pinch, mid)}"
        f"C{p(size - pinch, mid + pull)} {p(size, size - r - pull)} {p(size, size - r)}"
        f"A{fmt(r)} {fmt(r)} 0 0 1 {p(size - r, size)}"
        f"C{p(size - r - pull, size)} {p(mid + pull, size - pinch)} {p(mid, size - pinch)}"
        f"C{p(mid - pull, size - pinch)} {p(r + pull, size)} {p(r, size)}"
        f"A{fmt(r)} {fmt(r)} 0 0 1 {p(0, size - r)}"
        f"C{p(0, size - r - pull)} {p(pinch, mid + pull)} {p(pinch, mid)}"
        f"C{p(pinch, mid - pull)} {p(0, r + pull)} {p(0, r)}"
        f"A{fmt(r)} {fmt(r)} 0 0 1 {p(r, 0)}Z"
    )


def shield_path(x: float, y: float, size: float, radius: float, shoulder: float, m: float) -> str:
    mid = size / 2

    def p(px: float, py: float) -> str:
        return f"{fmt(x + px)} {fmt(y + py)}"

    return (
        f"M{p(radius, 0)}H{fmt(x + size - radius)}"
        f"A{fmt(radius)} {fmt(radius)} 0 0 1 {p(size, radius)}"
        f"V{fmt(y + shoulder)}"
        f"C{p(size, shoulder + 1.55 * m)} {p(mid + 1.6 * m, size)} {p(mid, size)}"
        f"C{p(mid - 1.6 * m, size)} {p(0, shoulder + 1.55 * m)} {p(0, shoulder)}"
        f"V{fmt(y + radius)}A{fmt(radius)} {fmt(radius)} 0 0 1 {p(radius, 0)}Z"
    )


# texture-patterns.ts

STITCH_WIDTH = 0.54
PIXEL_STEP = 0.15


def stitch_path(cx: float, cy: float, unit: float) -> str:
    w = unit * STITCH_WIDTH
    h = unit / 2
    half = h * math.sqrt(2) - w / 2
    bar: list[Point] = [
        (cx - half, cy - w / 2),
        (cx + half, cy - w / 2),
        (cx + half, cy + w / 2),
        (cx - half, cy + w / 2),
    ]
    inset = half / math.sqrt(2)
    return (
        polygon_path(rotate_points(bar, cx, cy, 45))
        + polygon_path(rotate_points(bar, cx, cy, -45))
        + circle_path(cx - inset, cy - inset, w / 2)
        + circle_path(cx + inset, cy - inset, w / 2)
        + circle_path(cx + inset, cy + inset, w / 2)
        + circle_path(cx - inset, cy + inset, w / 2)
    )


def pixel_tile_path(
    x0: float, y0: float, size: float, open_corners: Sequence[bool], step: float
) -> str:
    x1 = x0 + size
    y1 = y0 + size
    s = min(step, size / 4)
    points: list[Point] = []
    if open_corners[0]:
        points += [
            (x0, y0 + 2 * s),
            (x0 + s, y0 + 2 * s),
            (x0 + s, y0 + s),
            (x0 + 2 * s, y0 + s),
            (x0 + 2 * s, y0),
        ]
    else:
        points.append((x0, y0))
    if open_corners[1]:
        points += [
            (x1 - 2 * s, y0),
            (x1 - 2 * s, y0 + s),
            (x1 - s, y0 + s),
            (x1 - s, y0 + 2 * s),
            (x1, y0 + 2 * s),
        ]
    else:
        points.append((x1, y0))
    if open_corners[2]:
        points += [
            (x1, y1 - 2 * s),
            (x1 - s, y1 - 2 * s),
            (x1 - s, y1 - s),
            (x1 - 2 * s, y1 - s),
            (x1 - 2 * s, y1),
        ]
    else:
        points.append((x1, y1))
    if open_corners[3]:
        points += [
            (x0 + 2 * s, y1),
            (x0 + 2 * s, y1 - s),
            (x0 + s, y1 - s),
            (x0 + s, y1 - 2 * s),
            (x0, y1 - 2 * s),
        ]
    else:
        points.append((x0, y1))
    return polygon_path(points)
