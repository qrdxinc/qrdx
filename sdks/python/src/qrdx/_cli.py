"""``python -m qrdx``: draws a QR code to an SVG or PNG file, or SVG to standard output."""

from __future__ import annotations

import argparse
import base64
import json
import mimetypes
import sys
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from . import __version__
from ._design import (
    BODY_PATTERNS,
    CORNER_EYE_DOT_PATTERNS,
    CORNER_EYE_PATTERNS,
    LEVELS,
    LOGO_SHAPES,
)
from .errors import DataTooLongError, DesignError, UnsupportedLocally
from .qr import QR

DEFAULT_SIZE = 512
LOGO_SIZE = 0.25


def _color(value: str) -> Any:
    """A colour string, or a JSON paint such as a gradient."""
    text = value.strip()
    if text.startswith("{"):
        try:
            return json.loads(text)
        except json.JSONDecodeError as error:
            raise argparse.ArgumentTypeError(f"not valid JSON: {error}") from None
    return value


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m qrdx",
        description="Draws a QR code in QRdx's styles, locally. Without --output, the SVG goes to standard output.",
        epilog="Defaults are the library's (circle dots, gear eyes, circle centres), at 512 px.",
    )
    parser.add_argument("value", help="the text or URL to encode")
    parser.add_argument(
        "-o", "--output", help="file to write: .svg, or .png (needs the qrdx[png] extra)"
    )
    parser.add_argument("--size", type=float, help="width and height in pixels (default 512)")
    parser.add_argument(
        "--width", type=int, help="PNG width in pixels, when it differs from --size"
    )
    parser.add_argument(
        "-l", "--level", choices=LEVELS, help="error correction level (default Q; H with --logo)"
    )
    parser.add_argument(
        "--exact-level", action="store_true", help="keep --level instead of raising it for free"
    )
    parser.add_argument(
        "--margin", type=float, help="quiet zone in modules (default 0; 2 or more for print)"
    )
    parser.add_argument("--body", choices=BODY_PATTERNS, metavar="PATTERN", help="dot pattern")
    parser.add_argument(
        "--eye", choices=CORNER_EYE_PATTERNS, metavar="PATTERN", help="eye frame shape"
    )
    parser.add_argument(
        "--dot", choices=CORNER_EYE_DOT_PATTERNS, metavar="PATTERN", help="eye centre shape"
    )
    parser.add_argument("--fg", type=_color, help="dot colour: a CSS colour or a JSON gradient")
    parser.add_argument(
        "--bg", type=_color, help="background colour: a CSS colour or a JSON gradient"
    )
    parser.add_argument("--eye-color", type=_color, help="eye frame colour (default: --fg)")
    parser.add_argument("--dot-color", type=_color, help="eye centre colour (default: --fg)")
    parser.add_argument("--module-scale", type=float, help="size of each dot, 0.5 to 1")
    parser.add_argument(
        "--logo", type=Path, help="image file to put in the centre (PNG, JPEG, SVG…)"
    )
    parser.add_argument(
        "--logo-size", type=float, help="logo width in pixels (default a quarter of --size)"
    )
    parser.add_argument("--logo-shape", choices=LOGO_SHAPES, help="crop the logo to this shape")
    parser.add_argument(
        "--design", type=Path, help="JSON file with a design in the engine's camelCase shape"
    )
    parser.add_argument("--version", action="version", version=f"qrdx {__version__}")
    return parser


def _logo(path: Path, size: float, shape: str | None) -> dict[str, Any]:
    kind = mimetypes.guess_type(path.name)[0]
    if kind is None or not kind.startswith("image/"):
        raise DesignError(f"{path.name} doesn't look like an image")
    data = base64.b64encode(path.read_bytes()).decode("ascii")
    settings: dict[str, Any] = {
        "src": f"data:{kind};base64,{data}",
        "width": size,
        "height": size,
        "excavate": True,
    }
    if shape:
        settings["shape"] = shape
    return settings


def _design(args: argparse.Namespace) -> dict[str, Any]:
    design: dict[str, Any] = {}
    if args.design:
        try:
            loaded = json.loads(args.design.read_text(encoding="utf-8"))
        except json.JSONDecodeError as error:
            raise DesignError(f"{args.design.name} isn't valid JSON: {error}") from None
        if not isinstance(loaded, dict):
            raise DesignError(f"{args.design.name} must hold a JSON object")
        design.update(loaded)  # pyright: ignore[reportUnknownArgumentType]
    flags = {
        "size": args.size,
        "level": args.level,
        "exactLevel": args.exact_level or None,
        "margin": args.margin,
        "bodyPattern": args.body,
        "cornerEyePattern": args.eye,
        "cornerEyeDotPattern": args.dot,
        "fgColor": args.fg,
        "bgColor": args.bg,
        "eyeColor": args.eye_color,
        "dotColor": args.dot_color,
        "moduleScale": args.module_scale,
    }
    design.update({key: value for key, value in flags.items() if value is not None})
    design.setdefault("size", DEFAULT_SIZE)
    if args.logo:
        size = args.logo_size or round(design["size"] * LOGO_SIZE)
        design["imageSettings"] = _logo(args.logo, size, args.logo_shape)
        design.setdefault("level", "H")
    return design


def main(argv: Sequence[str] | None = None) -> int:
    parser = _parser()
    args = parser.parse_args(argv)
    try:
        code = QR(args.value, _design(args))
        if args.output:
            output = Path(args.output)
            if output.suffix.lower() not in (".svg", ".png"):
                parser.error(f"can't tell the format from {output.name}: use .svg or .png")
            code.save(output, width=args.width)
        else:
            sys.stdout.write(code.svg() + "\n")
    except UnsupportedLocally as error:
        print(f"qrdx: {error}", file=sys.stderr)
        return 2
    except (DesignError, DataTooLongError, OSError, ImportError) as error:
        print(f"qrdx: {error}", file=sys.stderr)
        return 1
    return 0
