"""``qrdx.QR``: a QR code drawn locally in QRdx's styles."""

from __future__ import annotations

import copy
from collections.abc import Mapping
from os import PathLike
from pathlib import Path
from typing import Any

from . import _design
from ._js import js_round
from ._png import svg_to_png
from ._qrcodegen import DataTooLongError as _EncoderDataTooLong
from ._render import DEFAULT_SIZE, Drawing, draw
from .errors import DataTooLongError


class QR:
    """A QR code for ``value``, drawn locally in pure Python.

    Pass the design as keyword arguments in snake_case
    (``body_pattern="rounded"``), as a dict in the engine's camelCase JSON
    shape (a design saved from the QRdx editor or the API), or both; keyword
    arguments win. Raises ``qrdx.DesignError`` for a design the schema
    refuses and ``qrdx.UnsupportedLocally`` for styles only the API draws.

    >>> code = QR("https://qrdx.dev", body_pattern="rounded", fg_color="#111827")
    >>> code.version, code.level
    (2, 'H')
    """

    def __init__(
        self, value: str, design: Mapping[str, Any] | None = None, /, **props: Any
    ) -> None:
        if not isinstance(value, str):  # pyright: ignore[reportUnnecessaryIsInstance]
            raise TypeError(f"value must be a string, not {type(value).__name__}")
        self._value = value
        self._design = _design.local(_design.merge(design, props))
        try:
            self._drawing: Drawing = draw(value, self._design)
        except _EncoderDataTooLong as error:
            raise DataTooLongError(str(error)) from error

    @property
    def value(self) -> str:
        """The encoded text."""
        return self._value

    @property
    def design(self) -> dict[str, Any]:
        """The design in the engine's camelCase JSON shape (a copy)."""
        return copy.deepcopy(self._design)

    @property
    def version(self) -> int:
        """QR version, 1 to 40."""
        return self._drawing.version

    @property
    def level(self) -> str:
        """Error correction level encoded: ``"L"``, ``"M"``, ``"Q"`` or ``"H"``.

        It can be higher than the design's ``level``: the encoder raises it
        while the data still fits the same version, unless ``exact_level``.
        """
        return self._drawing.level

    @property
    def mask(self) -> int:
        """The mask pattern, 0 to 7."""
        return self._drawing.mask

    @property
    def module_count(self) -> int:
        """Modules across the symbol, without the margin (``version * 4 + 17``)."""
        return len(self._drawing.matrix)

    @property
    def matrix(self) -> list[list[bool]]:
        """The symbol, row by row from the top: True for a dark module."""
        return [row[:] for row in self._drawing.matrix]

    def svg(self) -> str:
        """The SVG markup, the same the QRdx engine writes for this design."""
        return self._drawing.svg

    def png(self, width: int | None = None) -> bytes:
        """The code as PNG bytes, ``width`` pixels wide (the design's ``size`` by default).

        Needs the ``png`` extra (``pip install "qrdx[png]"``). A logo is drawn
        when its ``src`` is a ``data:`` URL; other logo sources are left out
        of the PNG, so a design can't make it read files or fetch URLs.
        """
        size = self._design.get("size", DEFAULT_SIZE)
        target = int(js_round(size)) if width is None else width
        if target < 1:
            raise ValueError(f"width must be at least 1, got {target}")
        svg = self._drawing.svg
        settings = self._design.get("imageSettings")
        if settings and not str(settings.get("src", "")).startswith("data:"):
            svg = draw(self._value, {**self._design, "imageSettings": {**settings, "src": ""}}).svg
        return svg_to_png(svg, target, target)

    def save(self, path: str | PathLike[str], *, width: int | None = None) -> None:
        """Writes the code to ``path``: SVG for ``.svg``, PNG for ``.png``."""
        target = Path(path)
        suffix = target.suffix.lower()
        if suffix == ".svg":
            target.write_text(self.svg(), encoding="utf-8")
        elif suffix == ".png":
            target.write_bytes(self.png(width))
        else:
            raise ValueError(f"can't tell the format from {target.name!r}: use .svg or .png")

    def __repr__(self) -> str:
        return f"QR({self._value!r}, version={self.version}, level={self.level!r})"


def make(value: str, design: Mapping[str, Any] | None = None, /, **props: Any) -> QR:
    """Shorthand for ``QR(value, design, **props)``."""
    return QR(value, design, **props)
