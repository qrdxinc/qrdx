"""The centre logo: ``logo.tsx``, ``logo-budget.ts``, ``codeword-map.ts`` and the logo
helpers of ``utils.tsx`` (``getImageSettings``, ``resolveErrorLevel``)."""

from __future__ import annotations

import math
import re
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from functools import lru_cache
from typing import Any

from . import _qrcodegen as qrcodegen
from ._js import fmt, hash_string
from ._svg import Node, el

LEVELS = ("L", "M", "Q", "H")
ECC = {
    "L": qrcodegen.QrCode.Ecc.LOW,
    "M": qrcodegen.QrCode.Ecc.MEDIUM,
    "Q": qrcodegen.QrCode.Ecc.QUARTILE,
    "H": qrcodegen.QrCode.Ecc.HIGH,
}

DEFAULT_IMG_SCALE = 0.1
AUTO_LEVEL_LOGO_COVERAGE = 0.07
LOGO_EC_SAFETY = 0.6
LOGO_ROUNDED_RADIUS = 0.22
LOGO_PLATE_INSET = 0.14

ImageSettings = dict[str, Any]


def encode_symbol(value: str, level: str, exact_level: bool) -> qrcodegen.QrCode:
    """``encodeSymbol``: the smallest version, the level raised for free unless ``exact_level``."""
    return qrcodegen.QrCode.encode_segments(
        qrcodegen.QrSegment.make_segments(value), ECC[level], 1, 40, -1, not exact_level
    )


def modules_of(qr: qrcodegen.QrCode) -> list[list[bool]]:
    size = qr.get_size()
    return [[qr.get_module(x, y) for x in range(size)] for y in range(size)]


def level_of(qr: qrcodegen.QrCode) -> str:
    return LEVELS[qr.get_error_correction_level().ordinal]


@dataclass(frozen=True)
class Excavation:
    x: int
    y: int
    w: int
    h: int


@dataclass(frozen=True)
class LogoBox:
    """The logo in modules, from the symbol's top-left (``getImageSettings``)."""

    x: float
    y: float
    w: float
    h: float
    excavation: Excavation | None


def _truthy_number(value: Any) -> bool:
    return bool(value) and not (isinstance(value, float) and math.isnan(value))


def image_box(
    cells: int, size: float, margin: float, settings: ImageSettings | None
) -> LogoBox | None:
    if settings is None:
        return None
    default_size = math.floor(size * DEFAULT_IMG_SCALE)
    scale = (cells + 2 * margin) / size
    width: Any = settings.get("width")
    height: Any = settings.get("height")
    w: float = (float(width) if _truthy_number(width) else default_size) * scale
    h: float = (float(height) if _truthy_number(height) else default_size) * scale
    x: float = cells / 2 - w / 2 if settings.get("x") is None else float(settings["x"]) * scale
    y: float = cells / 2 - h / 2 if settings.get("y") is None else float(settings["y"]) * scale
    excavation = None
    if settings.get("excavate"):
        pad = max(0, settings.get("padding") or 0) * scale
        floor_x = math.floor(x - pad)
        floor_y = math.floor(y - pad)
        excavation = Excavation(
            floor_x, floor_y, math.ceil(w + x + pad - floor_x), math.ceil(h + y + pad - floor_y)
        )
    return LogoBox(x, y, w, h, excavation)


def resolve_error_level(
    value: str,
    size: float,
    level: str,
    margin: float,
    settings: ImageSettings | None,
    auto_level: bool,
    exact_level: bool,
) -> str:
    """``resolveErrorLevel``: with ``autoLevel``, a logo over 7% of the code raises it to H."""
    effective = level
    if auto_level and settings and effective != "H":
        cells = encode_symbol(value, effective, exact_level).get_size()
        box = image_box(cells, size, margin, settings)
        if box is not None:
            area = box.excavation.w * box.excavation.h if box.excavation else box.w * box.h
            if area / (cells * cells) > AUTO_LEVEL_LOGO_COVERAGE:
                effective = "H"
    return effective


# codeword-map.ts

_MISDECODE_PROTECTION = {"1L": 3, "1M": 2, "1Q": 1, "1H": 1, "2L": 2, "3L": 1}


def _function_modules(version: int) -> bytearray:
    size = version * 4 + 17
    grid = bytearray(size * size)

    def mark(x: int, y: int) -> None:
        if 0 <= x < size and 0 <= y < size:
            grid[y * size + x] = 1

    for i in range(size):
        mark(6, i)
        mark(i, 6)
    for cx, cy in ((3, 3), (size - 4, 3), (3, size - 4)):
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                mark(cx + dx, cy + dy)
    positions: list[int] = []
    if version > 1:
        count = version // 7 + 2
        step = 26 if version == 32 else math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2
        positions.append(6)
        pos = size - 7
        while len(positions) < count:
            positions.insert(1, pos)
            pos -= step
    last = len(positions) - 1
    for i, cx in enumerate(positions):
        for j, cy in enumerate(positions):
            if (i == 0 and j == 0) or (i == 0 and j == last) or (i == last and j == 0):
                continue
            for dy in range(-2, 3):
                for dx in range(-2, 3):
                    mark(cx + dx, cy + dy)
    for i in range(9):
        mark(8, i)
        mark(i, 8)
    for i in range(8):
        mark(size - 1 - i, 8)
        mark(8, size - 1 - i)
    if version >= 7:
        for i in range(18):
            a = size - 11 + (i % 3)
            b = i // 3
            mark(a, b)
            mark(b, a)
    return grid


@dataclass(frozen=True)
class CodewordMap:
    blocks: int
    correctable: int
    block: tuple[int, ...]
    codeword: tuple[int, ...]


@lru_cache(maxsize=8)
def codeword_map(version: int, level: str) -> CodewordMap:
    size = version * 4 + 17
    ordinal = ECC[level].ordinal
    blocks = qrcodegen.QrCode._NUM_ERROR_CORRECTION_BLOCKS[ordinal][version]  # pyright: ignore[reportPrivateUsage]
    ecc_per_block = qrcodegen.QrCode._ECC_CODEWORDS_PER_BLOCK[ordinal][version]  # pyright: ignore[reportPrivateUsage]
    raw_codewords = qrcodegen.QrCode._get_num_raw_data_modules(version) // 8  # pyright: ignore[reportPrivateUsage]
    short_blocks = blocks - (raw_codewords % blocks)
    short_length = raw_codewords // blocks
    stream_block: list[int] = []
    stream_codeword: list[int] = []
    pad_slot = short_length - ecc_per_block
    for i in range(short_length + 1):
        for j in range(blocks):
            if j < short_blocks:
                if i == pad_slot:
                    continue
                stream_block.append(j)
                stream_codeword.append(i if i < pad_slot else i - 1)
            else:
                stream_block.append(j)
                stream_codeword.append(i)
    if len(stream_block) != raw_codewords:
        raise RuntimeError(f"codeword map: interleave mismatch at version {version}")
    is_function = _function_modules(version)
    block = [-1] * (size * size)
    codeword = [-1] * (size * size)
    total_bits = raw_codewords * 8
    index = 0
    right = size - 1
    while right >= 1:
        if right == 6:
            right = 5
        upward = ((right + 1) & 2) == 0
        for vert in range(size):
            for j in range(2):
                x = right - j
                y = size - 1 - vert if upward else vert
                m = y * size + x
                if not is_function[m] and index < total_bits:
                    stream = index >> 3
                    block[m] = stream_block[stream]
                    codeword[m] = stream_codeword[stream]
                    index += 1
        right -= 2
    if index != total_bits:
        raise RuntimeError(f"codeword map: placement mismatch at version {version}")
    protection = _MISDECODE_PROTECTION.get(f"{version}{level}", 0)
    return CodewordMap(blocks, (ecc_per_block - protection) // 2, tuple(block), tuple(codeword))


def damaged_codewords(cmap: CodewordMap, modules: Iterable[int]) -> list[int]:
    counts = [0] * cmap.blocks
    seen: set[int] = set()
    for m in modules:
        b = cmap.block[m]
        if b < 0:
            continue
        key = b * 4096 + cmap.codeword[m]
        if key not in seen:
            seen.add(key)
            counts[b] += 1
    return counts


# logo-budget.ts


@dataclass(frozen=True)
class _Budget:
    cells: int
    margin: float
    size: float
    cmap: CodewordMap


def _budget_context(
    value: str, size: float, margin: float, level: str, exact_level: bool
) -> _Budget:
    qr = encode_symbol(value, level, exact_level)
    return _Budget(qr.get_size(), margin, size, codeword_map(qr.get_version(), level_of(qr)))


def _within(context: _Budget, settings: ImageSettings) -> bool:
    n = context.cells
    box = image_box(n, context.size, context.margin, settings)
    if box is None:
        return True
    area = box.excavation or Excavation(
        math.floor(box.x),
        math.floor(box.y),
        math.ceil(box.x + box.w) - math.floor(box.x),
        math.ceil(box.y + box.h) - math.floor(box.y),
    )
    modules = [
        y * n + x
        for y in range(max(0, area.y), min(n, area.y + area.h))
        for x in range(max(0, area.x), min(n, area.x + area.w))
    ]
    worst = max(0, *damaged_codewords(context.cmap, modules))
    return worst <= math.floor(context.cmap.correctable * LOGO_EC_SAFETY)


def _fit_logo_width(
    value: str,
    size: float,
    margin: float,
    exact_level: bool,
    level: str,
    requested: float,
    layout: Callable[[float], ImageSettings],
) -> float:
    context = _budget_context(value, size, margin, level, exact_level)
    if _within(context, layout(requested)):
        return requested
    step = size * 0.005
    width = requested - step
    while width > 0:
        if _within(context, layout(width)):
            return width
        width -= step
    return 0


def cap_image_settings(
    value: str,
    size: float,
    margin: float,
    level: str,
    auto_level: bool,
    exact_level: bool,
    settings: ImageSettings | None,
) -> ImageSettings | None:
    """``capImageSettings``: the logo shrunk around its centre to what the code can repair."""
    if not settings:
        return None
    default_size = math.floor(size * DEFAULT_IMG_SCALE)
    width = settings["width"] if _truthy_number(settings.get("width")) else default_size
    height = settings["height"] if _truthy_number(settings.get("height")) else default_size

    def layout(next_width: float) -> ImageSettings:
        if next_width == width:
            return settings
        next_height = (height * next_width) / width
        out = {**settings, "width": next_width, "height": next_height}
        if settings.get("x") is not None:
            out["x"] = settings["x"] + (width - next_width) / 2
        if settings.get("y") is not None:
            out["y"] = settings["y"] + (height - next_height) / 2
        return out

    def drawn_at(candidate: ImageSettings) -> str:
        return resolve_error_level(value, size, level, margin, candidate, auto_level, exact_level)

    def fit_at(at_level: str) -> ImageSettings | None:
        fitted = _fit_logo_width(value, size, margin, exact_level, at_level, width, layout)
        return layout(fitted) if fitted > 0 else None

    drawn = drawn_at(settings)
    if drawn == level:
        return fit_at(level)
    at_drawn = fit_at(drawn)
    if at_drawn is not None and drawn_at(at_drawn) == drawn:
        return at_drawn
    return fit_at(level)


# logo.tsx

# React's pattern for javascript: URLs, which it replaces (render/attributes.ts)
_JAVASCRIPT_URL = re.compile(
    r"^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:",
    re.IGNORECASE,
)
_BLOCKED_URL = (
    "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')"
)


def _sanitize_url(url: str) -> str:
    return _BLOCKED_URL if _JAVASCRIPT_URL.match(url) else url


@dataclass(frozen=True)
class Box:
    x: float
    y: float
    w: float
    h: float


def _shape_element(shape: str, box: Box, extra: tuple[tuple[str, str], ...] = ()) -> Node:
    if shape == "circle":
        return el(
            "circle",
            ("cx", fmt(box.x + box.w / 2)),
            ("cy", fmt(box.y + box.h / 2)),
            ("r", fmt(min(box.w, box.h) / 2)),
            *extra,
        )
    radius = min(box.w, box.h) * LOGO_ROUNDED_RADIUS if shape == "rounded" else 0
    corner = (("rx", fmt(radius)), ("ry", fmt(radius))) if radius > 0 else ()
    return el(
        "rect",
        ("height", fmt(box.h)),
        ("width", fmt(box.w)),
        ("x", fmt(box.x)),
        ("y", fmt(box.y)),
        *corner,
        *extra,
    )


def _inset(box: Box, share: float) -> Box:
    dx = box.w * share
    dy = box.h * share
    return Box(box.x + dx, box.y + dy, box.w - 2 * dx, box.h - 2 * dy)


def render_logo(settings: ImageSettings, box: Box) -> Node:
    shape = settings.get("shape") or "square"
    plate = settings.get("plate")
    image_box_ = _inset(box, LOGO_PLATE_INSET) if plate else box
    src = _sanitize_url(settings.get("src") or "")

    def image(clip_id: str | None = None) -> Node:
        return el(
            "image",
            ("height", fmt(image_box_.h)),
            ("href", src or None),
            ("preserveAspectRatio", "none"),
            ("width", fmt(image_box_.w)),
            ("x", fmt(image_box_.x)),
            ("y", fmt(image_box_.y)),
            ("clip-path", f"url(#{clip_id})" if clip_id else None),
        )

    if shape == "square" and not plate:
        return image()
    clip_id = (
        None
        if shape == "square"
        else "qrdx-logo-"
        + hash_string(
            f"{shape}|{fmt(image_box_.x)}|{fmt(image_box_.y)}|{fmt(image_box_.w)}|{fmt(image_box_.h)}"
        )
    )
    return el(
        "g",
        children=[
            _shape_element(shape, box, (("fill", plate),)) if plate else None,
            el("clipPath", ("id", clip_id), children=[_shape_element(shape, image_box_)])
            if clip_id
            else None,
            image(clip_id),
        ],
    )
