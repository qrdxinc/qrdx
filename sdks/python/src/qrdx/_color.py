"""Colours: ``utils/parse-color.ts``, ``splitAlpha`` and the paint helpers."""

from __future__ import annotations

import math
import re
from typing import Any, NamedTuple, cast

from ._js import js_round, round_to

# The CSS named colours (CSS Color 4: 148 names), as rrggbb.
_CSS_NAMED_COLORS = {
    "aliceblue": "f0f8ff",
    "antiquewhite": "faebd7",
    "aqua": "00ffff",
    "aquamarine": "7fffd4",
    "azure": "f0ffff",
    "beige": "f5f5dc",
    "bisque": "ffe4c4",
    "black": "000000",
    "blanchedalmond": "ffebcd",
    "blue": "0000ff",
    "blueviolet": "8a2be2",
    "brown": "a52a2a",
    "burlywood": "deb887",
    "cadetblue": "5f9ea0",
    "chartreuse": "7fff00",
    "chocolate": "d2691e",
    "coral": "ff7f50",
    "cornflowerblue": "6495ed",
    "cornsilk": "fff8dc",
    "crimson": "dc143c",
    "cyan": "00ffff",
    "darkblue": "00008b",
    "darkcyan": "008b8b",
    "darkgoldenrod": "b8860b",
    "darkgray": "a9a9a9",
    "darkgreen": "006400",
    "darkgrey": "a9a9a9",
    "darkkhaki": "bdb76b",
    "darkmagenta": "8b008b",
    "darkolivegreen": "556b2f",
    "darkorange": "ff8c00",
    "darkorchid": "9932cc",
    "darkred": "8b0000",
    "darksalmon": "e9967a",
    "darkseagreen": "8fbc8f",
    "darkslateblue": "483d8b",
    "darkslategray": "2f4f4f",
    "darkslategrey": "2f4f4f",
    "darkturquoise": "00ced1",
    "darkviolet": "9400d3",
    "deeppink": "ff1493",
    "deepskyblue": "00bfff",
    "dimgray": "696969",
    "dimgrey": "696969",
    "dodgerblue": "1e90ff",
    "firebrick": "b22222",
    "floralwhite": "fffaf0",
    "forestgreen": "228b22",
    "fuchsia": "ff00ff",
    "gainsboro": "dcdcdc",
    "ghostwhite": "f8f8ff",
    "gold": "ffd700",
    "goldenrod": "daa520",
    "gray": "808080",
    "green": "008000",
    "greenyellow": "adff2f",
    "grey": "808080",
    "honeydew": "f0fff0",
    "hotpink": "ff69b4",
    "indianred": "cd5c5c",
    "indigo": "4b0082",
    "ivory": "fffff0",
    "khaki": "f0e68c",
    "lavender": "e6e6fa",
    "lavenderblush": "fff0f5",
    "lawngreen": "7cfc00",
    "lemonchiffon": "fffacd",
    "lightblue": "add8e6",
    "lightcoral": "f08080",
    "lightcyan": "e0ffff",
    "lightgoldenrodyellow": "fafad2",
    "lightgray": "d3d3d3",
    "lightgreen": "90ee90",
    "lightgrey": "d3d3d3",
    "lightpink": "ffb6c1",
    "lightsalmon": "ffa07a",
    "lightseagreen": "20b2aa",
    "lightskyblue": "87cefa",
    "lightslategray": "778899",
    "lightslategrey": "778899",
    "lightsteelblue": "b0c4de",
    "lightyellow": "ffffe0",
    "lime": "00ff00",
    "limegreen": "32cd32",
    "linen": "faf0e6",
    "magenta": "ff00ff",
    "maroon": "800000",
    "mediumaquamarine": "66cdaa",
    "mediumblue": "0000cd",
    "mediumorchid": "ba55d3",
    "mediumpurple": "9370db",
    "mediumseagreen": "3cb371",
    "mediumslateblue": "7b68ee",
    "mediumspringgreen": "00fa9a",
    "mediumturquoise": "48d1cc",
    "mediumvioletred": "c71585",
    "midnightblue": "191970",
    "mintcream": "f5fffa",
    "mistyrose": "ffe4e1",
    "moccasin": "ffe4b5",
    "navajowhite": "ffdead",
    "navy": "000080",
    "oldlace": "fdf5e6",
    "olive": "808000",
    "olivedrab": "6b8e23",
    "orange": "ffa500",
    "orangered": "ff4500",
    "orchid": "da70d6",
    "palegoldenrod": "eee8aa",
    "palegreen": "98fb98",
    "paleturquoise": "afeeee",
    "palevioletred": "db7093",
    "papayawhip": "ffefd5",
    "peachpuff": "ffdab9",
    "peru": "cd853f",
    "pink": "ffc0cb",
    "plum": "dda0dd",
    "powderblue": "b0e0e6",
    "purple": "800080",
    "rebeccapurple": "663399",
    "red": "ff0000",
    "rosybrown": "bc8f8f",
    "royalblue": "4169e1",
    "saddlebrown": "8b4513",
    "salmon": "fa8072",
    "sandybrown": "f4a460",
    "seagreen": "2e8b57",
    "seashell": "fff5ee",
    "sienna": "a0522d",
    "silver": "c0c0c0",
    "skyblue": "87ceeb",
    "slateblue": "6a5acd",
    "slategray": "708090",
    "slategrey": "708090",
    "snow": "fffafa",
    "springgreen": "00ff7f",
    "steelblue": "4682b4",
    "tan": "d2b48c",
    "teal": "008080",
    "thistle": "d8bfd8",
    "tomato": "ff6347",
    "turquoise": "40e0d0",
    "violet": "ee82ee",
    "wheat": "f5deb3",
    "white": "ffffff",
    "whitesmoke": "f5f5f5",
    "yellow": "ffff00",
    "yellowgreen": "9acd32",
}


class RGBA(NamedTuple):
    r: float
    g: float
    b: float
    a: float


_HEX = re.compile(r"[0-9a-f]{6}(?:[0-9a-f]{2})?")
_RGB_FUNCTION = re.compile(r"rgba?\(([^)]*)\)")
_CHANNEL_SPLIT = re.compile(r"[\s,]+")
_FLOAT_PREFIX = re.compile(r"[+-]?(?:Infinity|(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?)")


def _parse_float(value: str) -> float:
    """JavaScript's ``Number.parseFloat``: the longest number at the start."""
    match = _FLOAT_PREFIX.match(value.lstrip())
    if not match:
        return math.nan
    text = match.group(0)
    return float(text.replace("Infinity", "inf"))


def _parse_channel(value: str, maximum: float) -> float:
    trimmed = value.strip()
    parsed = _parse_float(trimmed)
    if math.isnan(parsed):
        return math.nan
    return (parsed / 100) * maximum if trimmed.endswith("%") else parsed


def parse_color(value: str | None) -> RGBA | None:
    """Hex, ``rgb()``/``rgba()``, ``transparent`` and the CSS colour names; None otherwise."""
    if not value:
        return None
    text = value.strip().lower()
    if text == "transparent":
        return RGBA(0, 0, 0, 0)
    named = _CSS_NAMED_COLORS.get(text)
    if named:
        return RGBA(int(named[0:2], 16), int(named[2:4], 16), int(named[4:6], 16), 1)
    if text.startswith("#"):
        hex_digits = text[1:]
        if len(hex_digits) in (3, 4):
            hex_digits = "".join(char + char for char in hex_digits)
        if not _HEX.fullmatch(hex_digits):
            return None
        alpha = int(hex_digits[6:8], 16) / 255 if len(hex_digits) == 8 else 1
        return RGBA(
            int(hex_digits[0:2], 16), int(hex_digits[2:4], 16), int(hex_digits[4:6], 16), alpha
        )
    function = _RGB_FUNCTION.fullmatch(text)
    if function:
        pieces = function.group(1).split("/")
        channels = pieces[0]
        alpha_text = pieces[1] if len(pieces) > 1 else None
        parts = [part for part in _CHANNEL_SPLIT.split(channels) if part]
        expected = 4 if alpha_text is None and len(parts) == 4 else 3
        if len(parts) != expected:
            return None
        alpha_part = (
            alpha_text if alpha_text is not None else (parts[3] if len(parts) > 3 else None)
        )
        r, g, b = (_parse_channel(part, 255) for part in parts[:3])
        a = 1.0 if alpha_part is None else _parse_channel(alpha_part, 1)
        if any(math.isnan(channel) for channel in (r, g, b, a)):
            return None
        return RGBA(
            min(max(r, 0), 255), min(max(g, 0), 255), min(max(b, 0), 255), min(max(a, 0), 1)
        )
    return None


def _hex2(value: float) -> str:
    return f"{int(js_round(min(max(value, 0), 255))):02x}"


def to_hex6(color: RGBA) -> str:
    return f"#{_hex2(color.r)}{_hex2(color.g)}{_hex2(color.b)}"


def split_alpha(color: str) -> tuple[str, float | None]:
    """A CSS colour as an opaque colour plus an opacity (``splitAlpha``).

    Colours without alpha, fully transparent ones and colours that don't
    parse come back unchanged, with no opacity.
    """
    parsed = parse_color(color)
    if parsed is None or parsed.a >= 1 or parsed.a <= 0:
        return color, None
    return to_hex6(parsed), round_to(parsed.a, 3)


Paint = dict[str, Any]


def normalize_color_config(color: Any, fallback: str = "#000000") -> Paint:
    """``normalizeColorConfig``: a colour string becomes a solid paint."""
    if not color:
        return {"type": "solid", "color": fallback}
    if isinstance(color, str):
        return {"type": "solid", "color": color}
    return color


def is_gradient(color: Any) -> bool:
    return isinstance(color, dict) and cast("dict[str, Any]", color).get("type") in (
        "linear",
        "radial",
        "angular",
    )


def get_solid_color(color: Any, fallback: str = "#000000") -> str:
    """``getSolidColor``: the one colour a paint stands for."""
    if not color:
        return fallback
    if isinstance(color, str):
        return color
    paint = cast("dict[str, Any]", color)
    kind = paint.get("type")
    if kind == "solid":
        return str(paint["color"])
    if kind == "image":
        return str(paint.get("underlay") or fallback)
    if kind == "palette":
        colors = cast("list[Any]", paint.get("colors") or [])
        return str((colors[0] if colors else "") or fallback)
    if kind in ("linear", "radial", "angular"):
        stops = cast("list[dict[str, Any]]", paint.get("stops") or [])
        return str((stops[0].get("color") if stops else "") or fallback)
    return fallback
