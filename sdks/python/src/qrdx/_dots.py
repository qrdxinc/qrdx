"""Eye centres: ``corner-dot.tsx`` (the retired diamond, star and banner are drawn by the API only)."""

from __future__ import annotations

import math

from ._js import fmt
from ._shapes import (
    circle_path,
    compact,
    cushion_path,
    heart_path,
    polygon_path,
    regular_polygon,
    rounded_rect_path,
    superellipse_points,
)
from ._svg import Node, el


def _rotate(angle: float, cx: float, cy: float) -> str:
    return compact("rotate(", angle, ",", cx, ",", cy, ")")


def _path(d: str) -> Node:
    return el("path", ("d", d))


# The message, diya and rounded-triangle centres, drawn in an 80-unit box
_A = 10.714_285_714_285_714
_B = 8.571_428_571_428_571
_C = 19.285_714_285_714_285
_TOP = 35.714_285_714_285_715


def corner_dot(cx: float, cy: float, radius: float, pattern: str, corner: str) -> Node:
    """The eye centre's element (``generateCornerDotPath``)."""
    size = radius * 2
    half = radius
    m = size / 3

    if pattern in ("leaf", "leaf-reverse", "drop", "drop-reverse"):
        outer = 0 if corner == "top-left" else 1 if corner == "top-right" else 3
        inner = (outer + 2) % 4
        round_ = 1.3 * m
        sharp = 0.7 * m

        def is_sharp(i: int) -> bool:
            if pattern == "leaf":
                return i in (outer, inner)
            if pattern == "leaf-reverse":
                return i not in (outer, inner)
            if pattern == "drop":
                return i == outer
            return i == inner

        tl, tr, br, bl = (sharp if is_sharp(i) else round_ for i in range(4))
        return _path(rounded_rect_path(cx - radius, cy - radius, size, size, (tl, tr, br, bl)))

    if pattern == "extra-rounded":
        return _path(rounded_rect_path(cx - radius, cy - radius, size, size, 1.15 * m))

    if pattern == "plus":
        a = 1.15 * m
        ln = radius
        return _path(
            polygon_path(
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
        )

    if pattern == "cross-rounded":
        a = 1.15 * m
        r = 0.5 * m
        return _path(
            rounded_rect_path(cx - radius, cy - a, size, 2 * a, r)
            + rounded_rect_path(cx - a, cy - radius, 2 * a, size, r)
        )

    if pattern == "hexagon":
        return _path(polygon_path(regular_polygon(cx, cy, 1.72 * m, 6)))

    if pattern == "octagon":
        return _path(polygon_path(regular_polygon(cx, cy, radius / math.cos(math.pi / 8), 8, 22.5)))

    if pattern == "flower":
        d = 0.6 * m
        petal = 0.9 * m
        return _path(
            circle_path(cx - d, cy - d, petal)
            + circle_path(cx + d, cy - d, petal)
            + circle_path(cx + d, cy + d, petal)
            + circle_path(cx - d, cy + d, petal)
            + circle_path(cx, cy, 1.2 * m)
        )

    if pattern == "heart":
        return _path(heart_path(cx, cy + 0.12 * m, 3.5 * m))

    if pattern == "squircle":
        return _path(polygon_path(superellipse_points(cx, cy, radius, radius, 4, 64)))

    if pattern == "dots":
        dots = [
            circle_path(cx + dx * m * 0.82, cy + dy * m * 0.82, 0.58 * m)
            for dy in (-1, 0, 1)
            for dx in (-1, 0, 1)
        ]
        return _path("".join(dots))

    if pattern == "cushion":
        return _path(cushion_path(cx - radius, cy - radius, size, 0.6 * m, 0.15 * m))

    if pattern == "square":
        return el(
            "rect",
            ("height", fmt(size)),
            ("transform", _rotate(0, cx, cy)),
            ("width", fmt(size)),
            ("x", fmt(cx - half)),
            ("y", fmt(cy - half)),
        )

    if pattern == "rounded":
        return el(
            "rect",
            ("height", fmt(size)),
            ("rx", fmt(radius * 0.5)),
            ("ry", fmt(radius * 0.5)),
            ("transform", _rotate(0, cx, cy)),
            ("width", fmt(size)),
            ("x", fmt(cx - half)),
            ("y", fmt(cy - half)),
        )

    if pattern in ("message", "message-reverse", "diya", "diya-reverse"):
        s = size / 30

        def tx(coord: float) -> float:
            return (coord - 40) * s + cx

        def ty(coord: float) -> float:
            return (coord - 40) * s + cy

        start = ("M ", tx(25), " ", ty(_TOP))
        if pattern == "diya-reverse":
            d = compact(
                *start, "v ", _C * s, "h ", _C * s, "a ", _A * s, " ", _A * s, ", 0, 0, 0, ",
                _A * s, " -", _A * s, "v -", _C * s, "h -", _C * s, "a ", _A * s, " ", _A * s,
                ", 0, 0, 0, -", _A * s, " ", _A * s, "z",
            )
        else:
            body = (
                *start, "v ", _B * s, "a ", _A * s, " ", _A * s, ", 0, 0, 0, ", _A * s, " ",
                _A * s, "h ", _C * s, "v -", _C * s, "a ", _A * s, " ", _A * s, ", 0, 0, 0, -",
                _A * s, " -", _A * s, "h -", _B * s,
            )
            if pattern == "diya":
                d = compact(*body, "H ", tx(25), "z")
            else:
                d = compact(*body, "a ", _A * s, " ", _A * s, ", 0, 0, 0, -", _A * s, " ", _A * s)
        angle = -180 if pattern == "message-reverse" else 0
        return el("path", ("clip-rule", "evenodd"), ("d", d), ("transform", _rotate(angle, cx, cy)))

    if pattern == "rounded-triangle":
        s = size / 21
        e = 12.857_142_857_142_856 * s
        f = 4.285_714_285_714_286 * s
        d = compact(
            "M ", (33.571_428_571_428_57 - 40) * s + cx, " ", (29.285_714_285_714_285 - 40) * s + cy,
            "h ", e, "c ", f, " 0 ", f, " ", f, " ", f, " ", f, "v ", e, "c 0 ", f, " -", f, " ",
            f, " -", f, " ", f, "h -", e, "c -", f, " 0 -", f, " -", f, " -", f, " -", f, "v -",
            e, "c 0 -", f, " ", f, " -", f, " ", f, " -", f, "z",
        )
        return el("path", ("d", d), ("transform", _rotate(45, cx, cy)))

    return el(
        "circle",
        ("cx", fmt(cx)),
        ("cy", fmt(cy)),
        ("r", fmt(radius)),
        ("transform", _rotate(0, cx, cy)),
    )
