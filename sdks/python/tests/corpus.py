"""Reading the conformance corpus (``sdks/conformance``) and comparing drawings with it."""

from __future__ import annotations

import json
import struct
import zlib
from functools import cache
from pathlib import Path
from typing import Any, cast
from xml.dom import minidom

CORPUS = Path(__file__).resolve().parents[2] / "conformance"


@cache
def manifest() -> dict[str, Any]:
    return cast(
        "dict[str, Any]", json.loads((CORPUS / "manifest.json").read_text(encoding="utf-8"))
    )


def case(case_id: str) -> dict[str, Any]:
    return cast(
        "dict[str, Any]",
        json.loads((CORPUS / "cases" / f"{case_id}.json").read_text(encoding="utf-8")),
    )


def case_ids(tier: str | None = None) -> list[str]:
    return [c["id"] for c in manifest()["cases"] if tier is None or c["tier"] == tier]


# SVG normalisation (sdks/conformance/README.md, "SVG normalisation")

_ESCAPES = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;"}


def _escape(value: str) -> str:
    return "".join(_ESCAPES.get(char, char) for char in value)


def normalize_svg(svg: str) -> str:
    document = minidom.parseString(svg)
    root = document.documentElement
    assert root is not None
    renames: dict[str, str] = {}

    def collect(node: minidom.Element) -> None:
        if node.hasAttribute("id"):
            renames.setdefault(node.getAttribute("id"), f"id{len(renames)}")
        for child in node.childNodes:
            if isinstance(child, minidom.Element):
                collect(child)

    collect(root)

    def rename(name: str, value: str) -> str:
        if name == "id":
            return renames.get(value, value)
        if name in ("href", "xlink:href") and value.startswith("#") and value[1:] in renames:
            return "#" + renames[value[1:]]
        for old, new in renames.items():
            value = value.replace(f"url(#{old})", f"url(#{new})")
        return value

    def write(node: minidom.Node) -> str:
        if isinstance(node, minidom.Text):
            return _escape(node.data)
        if not isinstance(node, minidom.Element):
            return ""
        attrs = sorted(node.attributes.items())
        parts = "".join(f' {name}="{_escape(rename(name, value))}"' for name, value in attrs)
        children = "".join(write(child) for child in node.childNodes)
        return f"<{node.tagName}{parts}>{children}</{node.tagName}>"

    return write(root)


# PNG decoding for the backstop (8-bit RGB or RGBA, not interlaced)


def decode_png(data: bytes) -> tuple[int, int, bytes]:
    """Width, height and straight RGBA pixels."""
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("not a PNG")
    pos = 8
    idat = b""
    width = height = color_type = 0
    while pos < len(data):
        (length,) = struct.unpack(">I", data[pos : pos + 4])
        kind = data[pos + 4 : pos + 8]
        body = data[pos + 8 : pos + 8 + length]
        pos += 12 + length
        if kind == b"IHDR":
            width, height, depth, color_type, _, _, interlace = struct.unpack(">IIBBBBB", body)
            if depth != 8 or interlace != 0 or color_type not in (2, 6):
                raise ValueError(
                    f"unsupported PNG: depth {depth}, colour type {color_type}, interlace {interlace}"
                )
        elif kind == b"IDAT":
            idat += body
    channels = 4 if color_type == 6 else 3
    raw = zlib.decompress(idat)
    stride = width * channels
    out = bytearray()
    previous = bytearray(stride)
    i = 0
    for _ in range(height):
        kind = raw[i]
        line = bytearray(raw[i + 1 : i + 1 + stride])
        i += 1 + stride
        for x in range(stride):
            a = line[x - channels] if x >= channels else 0
            b = previous[x]
            c = previous[x - channels] if x >= channels else 0
            if kind == 1:
                line[x] = (line[x] + a) & 255
            elif kind == 2:
                line[x] = (line[x] + b) & 255
            elif kind == 3:
                line[x] = (line[x] + ((a + b) >> 1)) & 255
            elif kind == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        if channels == 4:
            out += line
        else:
            for k in range(0, stride, 3):
                out += line[k : k + 3] + b"\xff"
        previous = line
    return width, height, bytes(out)


def png_difference(mine: bytes, expected: bytes, channel: int) -> float | None:
    """Share of pixels more than ``channel`` levels apart in any channel; None when sizes differ."""
    w1, h1, a = decode_png(mine)
    w2, h2, b = decode_png(expected)
    if (w1, h1) != (w2, h2):
        return None
    differ = 0
    for p in range(0, len(a), 4):
        if (
            abs(a[p] - b[p]) > channel
            or abs(a[p + 1] - b[p + 1]) > channel
            or abs(a[p + 2] - b[p + 2]) > channel
            or abs(a[p + 3] - b[p + 3]) > channel
        ):
            differ += 1
    return differ / (len(a) // 4)
