"""PNG output through resvg (the ``qrdx[png]`` extra), the rasterizer behind the engine's own PNG export."""

from __future__ import annotations

import re

_ROOT_SIZE = re.compile(r'^<svg height="[^"]*"(.*?) width="[^"]*"')


def svg_to_png(svg: str, width: int, height: int) -> bytes:
    """Draws ``svg`` into a ``width`` x ``height`` PNG.

    The root's ``width`` and ``height`` are set to the output size, so the
    viewBox is scaled exactly (resvg would otherwise round a fractional
    ``size`` before scaling it).
    """
    try:
        import resvg_py  # noqa: PLC0415
    except ImportError as error:
        raise ImportError(
            'PNG output needs the png extra: pip install "qrdx[png]"'
        ) from error
    sized = _ROOT_SIZE.sub(lambda m: f'<svg height="{height}"{m.group(1)} width="{width}"', svg, count=1)
    return bytes(resvg_py.svg_to_bytes(svg_string=sized, skip_system_fonts=True))
