"""JavaScript number and string behaviour the engine's output depends on.

The engine writes every number with JavaScript's ``String(number)`` and
rounds with ``Math.round``. Python's ``round()`` rounds half to even and
``repr()`` writes ``1e-06`` and ``100.0``, so both are reimplemented here
(``sdks/conformance/README.md``, "Numbers in the SVG").
"""

from __future__ import annotations

import math
import re
from collections.abc import Mapping, Sequence
from decimal import Decimal
from typing import cast

COORD_DECIMALS = 3
SCALE_DECIMALS = 6


def js_round(value: float) -> float:
    """``Math.round``: half toward positive infinity."""
    if not math.isfinite(value):
        return value
    floor = math.floor(value)
    return float(floor + 1 if value - floor >= 0.5 else floor)


def number(value: float) -> str:
    """``String(value)`` for a JavaScript number (a double)."""
    if isinstance(value, bool):
        raise TypeError("a bool is not a number")
    x = float(value)
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    digits_tuple = Decimal(repr(abs(x))).as_tuple()
    digits = "".join(str(d) for d in digits_tuple.digits)
    exponent = int(digits_tuple.exponent)
    stripped = digits.rstrip("0")
    exponent += len(digits) - len(stripped)
    digits = stripped.lstrip("0") or "0"
    k = len(digits)
    n = k + exponent
    if k <= n <= 21:
        out = digits + "0" * (n - k)
    elif 0 < n <= 21:
        out = f"{digits[:n]}.{digits[n:]}"
    elif -6 < n <= 0:
        out = "0." + "0" * (-n) + digits
    else:
        e = n - 1
        mantissa = digits if k == 1 else f"{digits[0]}.{digits[1:]}"
        out = f"{mantissa}e{'+' if e >= 0 else '-'}{abs(e)}"
    return sign + out


def round_to(value: float, decimals: int = COORD_DECIMALS) -> float:
    """``roundTo`` in ``utils/fmt.ts``: half up, never -0."""
    scale = 10.0**decimals
    return js_round(value * scale) / scale + 0.0


def fmt(value: float, decimals: int = COORD_DECIMALS) -> str:
    """``fmt`` in ``utils/fmt.ts``: rounded, no trailing zeros, no -0."""
    return number(round_to(value, decimals))


def imul(a: int, b: int) -> int:
    """``Math.imul``: 32-bit multiplication, as a signed 32-bit integer."""
    product = ((a & 0xFFFFFFFF) * (b & 0xFFFFFFFF)) & 0xFFFFFFFF
    return product - 0x100000000 if product & 0x80000000 else product


def to_base36(value: int) -> str:
    if value == 0:
        return "0"
    chars = "0123456789abcdefghijklmnopqrstuvwxyz"
    out = ""
    while value:
        value, rest = divmod(value, 36)
        out = chars[rest] + out
    return out


def utf16_units(value: str) -> list[int]:
    """The string's UTF-16 code units, as JavaScript's ``charCodeAt`` sees them."""
    data = value.encode("utf-16-le", "surrogatepass")
    return [data[i] | (data[i + 1] << 8) for i in range(0, len(data), 2)]


def hash_string(value: str) -> str:
    """``hashString`` in ``shapes.ts``: 32-bit FNV-1a over UTF-16 code units, base 36."""
    h = 0x811C9DC5
    for unit in utf16_units(value):
        h ^= unit
        h = imul(h, 0x01000193)
    return to_base36(h & 0xFFFFFFFF)


def hash2(x: int, y: int, salt: int = 0) -> float:
    """``hash2`` in ``shapes.ts``: a number in [0, 1) for a module position."""
    h = imul(x + 0x9E3779B9, 0x85EBCA6B) ^ imul(y + salt, 0xC2B2AE35)
    h = imul(h ^ ((h & 0xFFFFFFFF) >> 15), 0x2C1B3C6D)
    h = imul(h ^ ((h & 0xFFFFFFFF) >> 12), 0x297A2D39)
    h ^= (h & 0xFFFFFFFF) >> 15
    return (h & 0xFFFFFFFF) / 4_294_967_296


def _json_string(value: str) -> str:
    units = utf16_units(value)
    out = ['"']
    i = 0
    while i < len(units):
        unit = units[i]
        if 0xD800 <= unit <= 0xDBFF and i + 1 < len(units) and 0xDC00 <= units[i + 1] <= 0xDFFF:
            out.append(chr(0x10000 + ((unit - 0xD800) << 10) + (units[i + 1] - 0xDC00)))
            i += 2
            continue
        if unit in _JSON_ESCAPES:
            out.append(_JSON_ESCAPES[unit])
        elif unit < 0x20 or 0xD800 <= unit <= 0xDFFF:
            out.append(f"\\u{unit:04x}")
        else:
            out.append(chr(unit))
        i += 1
    out.append('"')
    return "".join(out)


_JSON_ESCAPES = {
    0x22: '\\"',
    0x5C: "\\\\",
    0x08: "\\b",
    0x0C: "\\f",
    0x0A: "\\n",
    0x0D: "\\r",
    0x09: "\\t",
}
_ARRAY_INDEX = re.compile(r"(?:0|[1-9][0-9]*)")


def _is_array_index(key: str) -> bool:
    return _ARRAY_INDEX.fullmatch(key) is not None and int(key) < 2**32 - 1


def json_stringify(value: object) -> str:
    """``JSON.stringify`` for JSON-shaped data, key order and numbers included.

    Lone surrogates come out escaped and integer-like keys first, ascending,
    as JavaScript orders an object's own keys.
    """
    if value is None:
        return "null"
    if value is True:
        return "true"
    if value is False:
        return "false"
    if isinstance(value, (int, float)):
        x = float(value)
        return number(x) if math.isfinite(x) else "null"
    if isinstance(value, str):
        return _json_string(value)
    if isinstance(value, Mapping):
        mapping = cast("Mapping[object, object]", value)
        items = [(str(k), v) for k, v in mapping.items()]
        indexed = sorted((kv for kv in items if _is_array_index(kv[0])), key=lambda kv: int(kv[0]))
        named = [kv for kv in items if not _is_array_index(kv[0])]
        parts = [f"{_json_string(k)}:{json_stringify(v)}" for k, v in [*indexed, *named]]
        return "{" + ",".join(parts) + "}"
    if isinstance(value, Sequence):
        sequence = cast("Sequence[object]", value)
        return "[" + ",".join(json_stringify(v) for v in sequence) + "]"
    raise TypeError(f"can't write {type(value).__name__} as JSON")
