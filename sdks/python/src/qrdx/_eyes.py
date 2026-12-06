"""Eye frames: ``corner-eye.ts`` (the retired ``curly`` frame is drawn by the API only)."""

from __future__ import annotations

import math

from ._js import round_to
from ._shapes import (
    Radii,
    compact,
    cushion_path,
    notched_rect_path,
    octagon_points,
    polygon_path,
    rounded_rect_path,
    scooped_rect_path,
    shield_path,
    superellipse_points,
)


def _outer_index(corner: str) -> int:
    return 0 if corner == "top-left" else 1 if corner == "top-right" else 3


def _facing_radii(corner: str, round_: float, sharp: float, inner: bool) -> Radii:
    outer = _outer_index(corner)
    opposite = (outer + 2) % 4
    tl, tr, br, bl = (sharp if i == outer or (inner and i == opposite) else round_ for i in range(4))
    return (tl, tr, br, bl)


def _chamfer(x: float, y: float, size: float, cut: float) -> str:
    m = size / 7
    inner_cut = max(0, (cut + math.sqrt(2) - 2) * m)
    return polygon_path(octagon_points(x, y, size, cut * m)) + polygon_path(
        octagon_points(x + m, y + m, 5 * m, inner_cut)
    )


def _leaf(x: float, y: float, size: float, corner: str, reverse: bool = False) -> str:
    m = size / 7

    def radii(round_: float) -> Radii:
        return _facing_radii(corner, 0, round_, True) if reverse else _facing_radii(corner, round_, 0, True)

    return rounded_rect_path(x, y, size, size, radii(2.5 * m)) + rounded_rect_path(
        x + m, y + m, 5 * m, 5 * m, radii(1.5 * m)
    )


def _drop(x: float, y: float, size: float, corner: str) -> str:
    m = size / 7
    return rounded_rect_path(x, y, size, size, _facing_radii(corner, 2.6 * m, 0, False)) + rounded_rect_path(
        x + m, y + m, 5 * m, 5 * m, _facing_radii(corner, 1.6 * m, 0, False)
    )


def _squircle(x: float, y: float, size: float) -> str:
    m = size / 7
    cx = x + size / 2
    cy = y + size / 2
    return polygon_path(superellipse_points(cx, cy, 3.5 * m, 3.5 * m, 4, 96)) + polygon_path(
        superellipse_points(cx, cy, 2.5 * m, 2.5 * m, 4, 96)
    )


def _cushion(x: float, y: float, size: float) -> str:
    m = size / 7
    pinch = 0.12 * m
    return cushion_path(x, y, size, 1.4 * m, pinch) + cushion_path(x + m, y + m, 5 * m, 0.7 * m, pinch)


def _shield(x: float, y: float, size: float) -> str:
    m = size / 7
    return shield_path(x, y, size, 0.7 * m, 3.9 * m, m) + shield_path(
        x + m, y + m, 5 * m, 0.35 * m, 2.7 * m, 0.8 * m
    )


def _petal(x: float, y: float, size: float, corner: str) -> str:
    m = size / 7
    return rounded_rect_path(x, y, size, size, _facing_radii(corner, 0.5 * m, 2.5 * m, False)) + rounded_rect_path(
        x + m, y + m, 5 * m, 5 * m, _facing_radii(corner, 0.25 * m, 1.5 * m, False)
    )


def _round_hole(x: float, y: float, m: float) -> str:
    return rounded_rect_path(x + m, y + m, 5 * m, 5 * m, 1.5 * m)


def _porthole(x: float, y: float, size: float) -> str:
    m = size / 7
    outline = polygon_path(superellipse_points(x + size / 2, y + size / 2, 3.5 * m, 3.5 * m, 2.75, 96))
    return outline + notched_rect_path(x + m, y + m, 5 * m, 5 * m, 0.52 * m)


def _notch(x: float, y: float, size: float) -> str:
    m = size / 7
    return scooped_rect_path(x, y, size, size, 1.15 * m) + scooped_rect_path(
        x + m, y + m, 5 * m, 5 * m, 0.74 * m
    )


def _plus(x: float, y: float, size: float) -> str:
    m = size / 7
    return notched_rect_path(x, y, size, size, 0.8 * m) + notched_rect_path(
        x + m, y + m, 5 * m, 5 * m, 0.52 * m
    )


CornerStyle = tuple[str, float]


def _corners_path(
    x: float, y: float, size: float, corners: tuple[CornerStyle, CornerStyle, CornerStyle, CornerStyle]
) -> str:
    tl, tr, br, bl = corners

    def p(px: float, py: float) -> str:
        return compact(x + px, " ", y + py)

    def to(corner: CornerStyle, to_x: float, to_y: float) -> str:
        if corner[0] == "round":
            return compact("A", corner[1], " ", corner[1], " 0 0 1 ", p(to_x, to_y))
        return compact("L", p(to_x, to_y))

    return (
        compact("M", p(tl[1], 0), "L", p(size - tr[1], 0))
        + to(tr, size, tr[1])
        + compact("L", p(size, size - br[1]))
        + to(br, size - br[1], size)
        + compact("L", p(bl[1], size))
        + to(bl, 0, size - bl[1])
        + compact("L", p(0, tl[1]))
        + to(tl, tl[1], 0)
        + "Z"
    )


def _ring_corners(m: float, is_round: list[bool]) -> tuple[
    tuple[CornerStyle, CornerStyle, CornerStyle, CornerStyle],
    tuple[CornerStyle, CornerStyle, CornerStyle, CornerStyle],
]:
    o = [("round", 2.8 * m) if r else ("cut", 1.6 * m) for r in is_round]
    i = [("round", 1.5 * m) if r else ("cut", 1.01 * m) for r in is_round]
    return (o[0], o[1], o[2], o[3]), (i[0], i[1], i[2], i[3])


def _bud(x: float, y: float, size: float, corner: str) -> str:
    m = size / 7
    outer = _outer_index(corner)
    opposite = (outer + 2) % 4
    outer_corners, inner_corners = _ring_corners(m, [i in (outer, opposite) for i in range(4)])
    return _corners_path(x, y, size, outer_corners) + _corners_path(x + m, y + m, 5 * m, inner_corners)


def _bowl(x: float, y: float, size: float) -> str:
    m = size / 7
    return _corners_path(
        x, y, size, (("cut", 1.6 * m), ("cut", 1.6 * m), ("round", 3 * m), ("round", 3 * m))
    ) + _round_hole(x, y, m)


def _square(x: float, y: float, size: float) -> str:
    m = size / 7
    return compact("M ", x, " ", y, "v ", size, "h ", size, "v -", size, "z") + compact(
        "M ", x + m, " ", y + m, "h ", 5 * m, "v ", 5 * m, "h -", 5 * m, "z"
    )


def _rounded_ring(x: float, y: float, size: float, r: float, r2: float) -> str:
    m = size / 7
    outer = (
        compact("M ", x + r, " ", y)
        + compact("h ", size - 2 * r)
        + compact("a ", r, " ", r, " 0 0 1 ", r, " ", r)
        + compact("v ", size - 2 * r)
        + compact("a ", r, " ", r, " 0 0 1 ", -r, " ", r)
        + compact("h ", -(size - 2 * r))
        + compact("a ", r, " ", r, " 0 0 1 ", -r, " ", -r)
        + compact("v ", -(size - 2 * r))
        + compact("a ", r, " ", r, " 0 0 1 ", r, " ", -r, "z")
    )
    inner = (
        compact("M ", x + m + r2, " ", y + m)
        + compact("h ", 5 * m - 2 * r2)
        + compact("a ", r2, " ", r2, " 0 0 1 ", r2, " ", r2)
        + compact("v ", 5 * m - 2 * r2)
        + compact("a ", r2, " ", r2, " 0 0 1 ", -r2, " ", r2)
        + compact("h ", -(5 * m - 2 * r2))
        + compact("a ", r2, " ", r2, " 0 0 1 ", -r2, " ", -r2)
        + compact("v ", -(5 * m - 2 * r2))
        + compact("a ", r2, " ", r2, " 0 0 1 ", r2, " ", -r2, "z")
    )
    return outer + inner


def _circle(x: float, y: float, size: float) -> str:
    cx = x + size / 2
    cy = y + size / 2
    # Radii are rounded before they are doubled (fmt.ts explains why)
    outer = round_to(size / 2)
    inner = round_to(size * (2.5 / 7))
    return (
        compact("M ", cx - outer, " ", cy)
        + compact("a ", outer, " ", outer, " 0 1 0 ", outer * 2, " 0")
        + compact("a ", outer, " ", outer, " 0 1 0 ", -outer * 2, " 0z")
        + compact("M ", cx - inner, " ", cy)
        + compact("a ", inner, " ", inner, " 0 1 1 ", inner * 2, " 0")
        + compact("a ", inner, " ", inner, " 0 1 1 ", -inner * 2, " 0z")
    )


# The gear frame, drawn in a 74.7002-unit box: (command, coordinates).
_GEAR: tuple[tuple[str, tuple[float, ...]], ...] = (
    ("M", (37.3496, 0)),
    ("C", (39.2939, 0, 40.9948, 1.03842, 41.9287, 2.59082)),
    ("C", (43.2293, 1.34013, 45.1347, 0.780267, 47.0098, 1.28027)),
    ("C", (48.8871, 1.78928, 50.261, 3.23767, 50.7578, 4.98438)),
    ("C", (52.3454, 4.0996, 54.3432, 4.047, 56.0303, 5.01953)),
    ("C", (57.7094, 5.98752, 58.6586, 7.73647, 58.6924, 9.5459)),
    ("C", (60.4517, 9.10661, 62.3883, 9.57215, 63.7598, 10.9502)),
    ("C", (65.1282, 12.3253, 65.5963, 14.2585, 65.1641, 16.0127)),
    ("C", (66.974, 16.044, 68.7242, 16.9982, 69.7002, 18.6797)),
    ("C", (70.6781, 20.3647, 70.6241, 22.3635, 69.7402, 23.9502)),
    ("C", (71.4776, 24.4496, 72.9194, 25.8232, 73.4199, 27.7002)),
    ("C", (73.927, 29.5707, 73.3661, 31.4794, 72.1104, 32.7822)),
    ("C", (73.6621, 33.7163, 74.7002, 35.4166, 74.7002, 37.3604)),
    ("C", (74.7001, 39.307, 73.6582, 41.0084, 72.1025, 41.9414)),
    ("C", (73.357, 43.245, 73.9207, 45.1525, 73.4199, 47.0303)),
    ("C", (72.9187, 48.9027, 71.4782, 50.2735, 69.7383, 50.7734)),
    ("C", (70.6201, 52.3601, 70.6716, 54.3549, 69.7002, 56.04)),
    ("C", (68.7237, 57.7225, 66.9721, 58.6729, 65.1611, 58.7031)),
    ("C", (65.598, 60.4623, 65.131, 62.3982, 63.7598, 63.7695)),
    ("C", (62.3847, 65.138, 60.4515, 65.6061, 58.6973, 65.1738)),
    ("C", (58.6635, 66.9833, 57.7094, 68.7322, 56.0303, 69.7002)),
    ("C", (54.3461, 70.6777, 52.348, 70.6248, 50.7617, 69.7422)),
    ("C", (50.2643, 71.4831, 48.8896, 72.9284, 47.0098, 73.4297)),
    ("C", (45.1389, 73.9368, 43.2296, 73.3763, 41.9268, 72.1201)),
    ("C", (40.9927, 73.6717, 39.2932, 74.71, 37.3496, 74.71)),
    ("C", (35.4051, 74.7098, 33.7042, 73.6711, 32.7705, 72.1182)),
    ("C", (31.4697, 73.3758, 29.5597, 73.9418, 27.6797, 73.4404)),
    ("V", (73.4502,)),
    ("C", (25.8065, 72.9422, 24.434, 71.4985, 23.9346, 69.7568)),
    ("C", (22.3504, 70.6301, 20.3591, 70.6781, 18.6797, 69.71)),
    ("C", (16.9957, 68.7391, 16.045, 66.9831, 16.0166, 65.168)),
    ("C", (14.2547, 65.6091, 12.3134, 65.1435, 10.9395, 63.7695)),
    ("C", (9.5687, 62.3919, 9.10168, 60.454, 9.53809, 58.6973)),
    ("C", (7.72791, 58.6641, 5.97815, 57.71, 5.00977, 56.0303)),
    ("C", (4.03552, 54.3517, 4.08377, 52.3649, 4.95801, 50.7812)),
    ("C", (3.21705, 50.2839, 1.77087, 48.9101, 1.26953, 47.0303)),
    ("V", (47.0205,)),
    ("C", (0.762081, 45.1489, 1.32758, 43.2375, 2.58496, 41.9346)),
    ("C", (1.03604, 41, 0.000108484, 39.3019, 0, 37.3604)),
    ("C", (0, 35.4159, 1.03815, 33.7141, 2.59082, 32.7803)),
    ("C", (1.34044, 31.4797, 0.780389, 29.575, 1.28027, 27.7002)),
    ("C", (1.78258, 25.8232, 3.22806, 24.4482, 4.97363, 23.9512)),
    ("C", (4.08938, 22.3638, 4.03743, 20.3664, 5.00977, 18.6797)),
    ("C", (5.97815, 16.9999, 7.72788, 16.0496, 9.53809, 16.0166)),
    ("C", (9.10139, 14.2576, 9.56846, 12.3214, 10.9395, 10.9502)),
    ("C", (12.3171, 9.57911, 14.2558, 9.11137, 16.0127, 9.54785)),
    ("C", (16.0426, 7.73421, 16.9969, 5.97989, 18.6797, 5.00977)),
    ("C", (20.3596, 4.03474, 22.3521, 4.08468, 23.9365, 4.96094)),
    ("C", (24.4378, 3.22749, 25.8059, 1.7898, 27.6797, 1.29004)),
    ("C", (29.5511, 0.78264, 31.4617, 1.34357, 32.7646, 2.60059)),
    ("C", (33.6971, 1.04268, 35.4013, 0.000152405, 37.3496, 0)),
    ("Z", ()),
    ("M", (41.0615, 9.17578)),
    ("C", (40.1006, 10.1057, 38.793, 10.6797, 37.3496, 10.6797)),
    ("C", (35.9064, 10.6796, 34.5985, 10.1066, 33.6377, 9.17676)),
    ("C", (32.9511, 10.3241, 31.8358, 11.2176, 30.4404, 11.5898)),
    ("C", (29.0527, 11.9661, 27.6436, 11.7542, 26.4766, 11.1074)),
    ("C", (26.1072, 12.3879, 25.2629, 13.5333, 24.0195, 14.25)),
    ("C", (22.7695, 14.9754, 21.347, 15.1322, 20.0479, 14.8047)),
    ("C", (20.0289, 16.1454, 19.5108, 17.4793, 18.4902, 18.5)),
    ("C", (17.4696, 19.5158, 16.1409, 20.033, 14.8066, 20.0566)),
    ("C", (15.1312, 21.3534, 14.9738, 22.7723, 14.25, 24.0195)),
    ("C", (13.5243, 25.2699, 12.3701, 26.1148, 11.082, 26.4795)),
    ("C", (11.7347, 27.6479, 11.9529, 29.062, 11.5801, 30.46)),
    ("C", (11.2085, 31.8485, 10.3194, 32.9607, 9.17578, 33.6475)),
    ("C", (10.106, 34.6084, 10.6797, 35.9167, 10.6797, 37.3604)),
    ("C", (10.6796, 38.805, 10.1053, 40.1141, 9.17383, 41.0752)),
    ("C", (10.3132, 41.7614, 11.1999, 42.871, 11.5703, 44.2598)),
    ("C", (11.946, 45.6504, 11.7335, 47.0592, 11.0889, 48.2266)),
    ("C", (12.377, 48.593, 13.5297, 49.441, 14.25, 50.6904)),
    ("C", (14.9754, 51.9405, 15.1322, 53.3629, 14.8047, 54.6621)),
    ("C", (16.142, 54.6835, 17.4721, 55.2016, 18.4902, 56.2197)),
    ("C", (19.5097, 57.2441, 20.0278, 58.5787, 20.0479, 59.918)),
    ("C", (21.3469, 59.5917, 22.7696, 59.7493, 24.0195, 60.4697)),
    ("C", (25.2676, 61.1892, 26.1117, 62.3406, 26.4775, 63.627)),
    ("C", (27.6424, 62.9822, 29.0498, 62.7688, 30.4404, 63.1396)),
    ("C", (31.8284, 63.5112, 32.9402, 64.3999, 33.627, 65.543)),
    ("C", (34.5887, 64.6072, 35.9012, 64.0304, 37.3496, 64.0303)),
    ("C", (38.7912, 64.0303, 40.098, 64.6023, 41.0586, 65.5303)),
    ("C", (41.7458, 64.3887, 42.8594, 63.5007, 44.25, 63.1299)),
    ("C", (45.643, 62.7522, 47.057, 62.9676, 48.2266, 63.6201)),
    ("C", (48.5931, 62.3323, 49.4413, 61.1801, 50.6904, 60.46)),
    ("C", (51.9373, 59.7364, 53.3558, 59.5781, 54.6523, 59.9023)),
    ("C", (54.6744, 58.5659, 55.1925, 57.2372, 56.21, 56.2197)),
    ("C", (57.2339, 55.2007, 58.5676, 54.6816, 59.9062, 54.6611)),
    ("C", (59.5835, 53.3649, 59.7414, 51.9468, 60.46, 50.7002)),
    ("C", (61.1797, 49.4517, 62.3312, 48.6068, 63.6182, 48.2412)),
    ("C", (62.9651, 47.0726, 62.7473, 45.658, 63.1201, 44.2598)),
    ("C", (63.4916, 42.8718, 64.3794, 41.7591, 65.5225, 41.0723)),
    ("C", (64.5929, 40.1115, 64.0206, 38.8033, 64.0205, 37.3604)),
    ("C", (64.0205, 35.9186, 64.5915, 34.611, 65.5195, 33.6504)),
    ("C", (64.3785, 32.9631, 63.4908, 31.8501, 63.1201, 30.46)),
    ("C", (62.7421, 29.0656, 62.9572, 27.6498, 63.6113, 26.4795)),
    ("C", (62.3272, 26.1115, 61.1784, 25.2657, 60.46, 24.0195)),
    ("C", (59.7364, 22.7727, 59.5781, 21.3541, 59.9023, 20.0576)),
    ("C", (58.5626, 20.038, 57.23, 19.52, 56.21, 18.5)),
    ("C", (55.1931, 17.4783, 54.675, 16.1482, 54.6523, 14.8125)),
    ("C", (53.3557, 15.1357, 51.9374, 14.9785, 50.6904, 14.2598)),
    ("C", (49.4399, 13.5339, 48.5931, 12.3801, 48.2285, 11.0918)),
    ("C", (47.0603, 11.7439, 45.6474, 11.9624, 44.25, 11.5898)),
    ("V", (11.5801,)),
    ("C", (42.8613, 11.2085, 41.7483, 10.3196, 41.0615, 9.17578)),
    ("Z", ()),
)


def _gear(x: float, y: float, size: float) -> str:
    scale = size / 74.7002
    parts: list[str] = []
    for command, values in _GEAR:
        parts.append(command)
        if command == "V":
            parts.append(compact(values[0] * scale + y))
            continue
        parts.append(
            " ".join(
                compact(value * scale + (x if i % 2 == 0 else y)) for i, value in enumerate(values)
            )
        )
    return "".join(parts)


def _legacy(size: float) -> tuple[float, float]:
    """The diya, message and pointy frames span 5..75 of an 80-unit box."""
    return size / 70, 5.0


def _diya(x: float, y: float, size: float) -> str:
    s, _ = _legacy(size)

    def t(coord: float, offset: float) -> float:
        return (coord - 5) * s + offset

    return compact(
        "M ", t(5, x), " ", t(30, y), "v ", 20 * s, "a ", 25 * s, " ", 25 * s, ", 0, 0, 0, ",
        25 * s, " ", 25 * s, "h ", 45 * s, "v -", 45 * s, "a ", 25 * s, " ", 25 * s,
        ", 0, 0, 0, -", 25 * s, " -", 25 * s, "h -", 20 * s, "H ", t(5, x), "zM ", t(30, x), " ",
        t(15, y), "h ", 20 * s, "a ", 15 * s, " ", 15 * s, ", 0, 0, 1, ", 15 * s, " ", 15 * s,
        "v ", 35 * s, "h -", 35 * s, "a ", 15 * s, " ", 15 * s, ", 0, 0, 1, -", 15 * s, " -",
        15 * s, "v -", 35 * s, "z",
    )


def _message(x: float, y: float, size: float) -> str:
    s, _ = _legacy(size)

    def t(coord: float, offset: float) -> float:
        return (coord - 5) * s + offset

    return compact(
        "M ", t(5, x), " ", t(40, y), "a ", 35 * s, " ", 35 * s, ", 0, 0, 0, ", 35 * s, " ",
        35 * s, "h ", 30 * s, "a ", 5 * s, " ", 5 * s, ", 0, 0, 0, ", 5 * s, " -", 5 * s,
        "v -", 30 * s, "a ", 35 * s, " ", 35 * s, ", 0, 0, 0, -", 35 * s, " -", 35 * s,
        "a ", 35 * s, " ", 35 * s, ", 0, 0, 0, -", 35 * s, " ", 35 * s, "zM ", t(40, x), " ",
        t(15, y), "a ", 25 * s, " ", 25 * s, ", 0, 0, 1, ", 25 * s, " ", 25 * s, "v ", 25 * s,
        "h -", 25 * s, "a ", 25 * s, " ", 25 * s, ", 0, 0, 1, -", 25 * s, " -", 25 * s,
        "a ", 25 * s, " ", 25 * s, ", 0, 0, 1, ", 25 * s, " -", 25 * s, "z",
    )


def _pointy(x: float, y: float, size: float) -> str:
    s, _ = _legacy(size)

    def t(coord: float, offset: float) -> float:
        return (coord - 5) * s + offset

    return compact(
        "M ", t(5, x), " ", t(30, y), "v ", 20 * s, "a ", 25 * s, " ", 25 * s, ", 0, 0, 0, ",
        25 * s, " ", 25 * s, "h ", 45 * s, "v -", 45 * s, "a ", 25 * s, " ", 25 * s,
        ", 0, 0, 0, -", 25 * s, " -", 25 * s, "h -", 20 * s, "a ", 25 * s, " ", 25 * s,
        ", 0, 0, 0, -", 25 * s, " ", 25 * s, "M ", t(30, x), " ", t(15, y), "h ", 20 * s,
        "a ", 15 * s, " ", 15 * s, ", 0, 0, 1, ", 15 * s, " ", 15 * s, "v ", 35 * s, "h -",
        35 * s, "a ", 15 * s, " ", 15 * s, ", 0, 0, 1, -", 15 * s, " -", 15 * s, "v -", 20 * s,
        "a ", 15 * s, " ", 15 * s, ", 0, 0, 1, ", 15 * s, " -", 15 * s, "z",
    )


def corner_square_path(x: float, y: float, size: float, pattern: str, corner: str) -> str:
    """Path data of an eye frame (drawn with fill-rule evenodd)."""
    if pattern == "leaf":
        return _leaf(x, y, size, corner)
    if pattern == "leaf-reverse":
        return _leaf(x, y, size, corner, True)
    if pattern == "drop":
        return _drop(x, y, size, corner)
    if pattern == "octagon":
        return _chamfer(x, y, size, 1.6)
    if pattern == "bevel":
        return _chamfer(x, y, size, 1.1)
    if pattern == "squircle":
        return _squircle(x, y, size)
    if pattern == "cushion":
        return _cushion(x, y, size)
    if pattern == "shield":
        return _shield(x, y, size)
    if pattern == "petal":
        return _petal(x, y, size, corner)
    if pattern == "porthole":
        return _porthole(x, y, size)
    if pattern == "notch":
        return _notch(x, y, size)
    if pattern == "plus":
        return _plus(x, y, size)
    if pattern == "bud":
        return _bud(x, y, size, corner)
    if pattern == "bowl":
        return _bowl(x, y, size)
    if pattern == "gear":
        return _gear(x, y, size)
    if pattern == "rounded":
        m = size / 7
        return _rounded_ring(x, y, size, m * 0.875, m * 0.4375)
    if pattern == "circle":
        return _circle(x, y, size)
    if pattern == "diya":
        return _diya(x, y, size)
    if pattern == "extra-rounded":
        m = size / 7
        return _rounded_ring(x, y, size, m * 1.5, m * 0.75)
    if pattern == "message":
        return _message(x, y, size)
    if pattern == "pointy":
        return _pointy(x, y, size)
    return _square(x, y, size)
