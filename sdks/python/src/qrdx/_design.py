"""Designs: snake_case keyword arguments and camelCase design dicts, checked against
the rules of ``sdks/conformance/design.schema.json`` and sorted into what draws
locally (T1) and what only the API draws (T2 and T3)."""

from __future__ import annotations

import copy
import math
import re
from collections.abc import Callable, Mapping
from typing import Any, cast

from .errors import DesignError, UnsupportedLocally

LEVELS = ("L", "M", "Q", "H")

BODY_PATTERNS = (
    "circle",
    "circle-large",
    "square",
    "diamond",
    "circle-mixed",
    "pacman",
    "rounded",
    "small-square",
    "vertical-line",
    "horizontal-line",
    "liquid",
    "liquid-horizontal",
    "liquid-vertical",
    "classy",
    "classy-rounded",
    "leaf",
    "plus",
    "hexagon",
    "star",
    "heart",
    "random-dots",
    "mosaic",
    "octagon",
    "stitch",
    "pixel",
)
CORNER_EYE_PATTERNS = (
    "square",
    "rounded",
    "gear",
    "circle",
    "diya",
    "extra-rounded",
    "message",
    "pointy",
    "leaf",
    "drop",
    "octagon",
    "bevel",
    "squircle",
    "cushion",
    "shield",
    "petal",
    "leaf-reverse",
    "porthole",
    "notch",
    "plus",
    "bud",
    "bowl",
)
CORNER_EYE_DOT_PATTERNS = (
    "square",
    "rounded",
    "circle",
    "message",
    "message-reverse",
    "diya",
    "diya-reverse",
    "rounded-triangle",
    "leaf",
    "drop",
    "plus",
    "cross-rounded",
    "hexagon",
    "octagon",
    "flower",
    "heart",
    "squircle",
    "dots",
    "extra-rounded",
    "leaf-reverse",
    "drop-reverse",
    "cushion",
)
# Retired shapes: still in the schema, drawn by the API only (T3)
RETIRED_CORNER_EYE_PATTERNS = ("curly",)
RETIRED_CORNER_EYE_DOT_PATTERNS = ("diamond", "star", "banner")
# Withdrawn before release: drawn as the shape each maps to
WITHDRAWN_BODY_PATTERNS = (
    "x",
    "pebble",
    "flower",
    "beads",
    "bubble",
    "chain",
    "petal",
    "drop",
    "squircle",
)
WITHDRAWN_CORNER_EYE_PATTERNS = ("pebble", "tag", "crest", "doodle", "stamp")
WITHDRAWN_CORNER_EYE_DOT_PATTERNS = ("bevel", "notch")

LOGO_SHAPES = ("square", "rounded", "circle")
EYE_GRADIENT_SPANS = ("corner", "code")
MODULE_FINISHES = ("flat", "gloss", "clay", "keycap", "studs", "blocks")
EYE_POSITIONS = ("topLeft", "topRight", "bottomLeft")

T1_PROPS = (
    "size",
    "level",
    "exactLevel",
    "autoLevel",
    "margin",
    "bgColor",
    "fgColor",
    "eyeColor",
    "dotColor",
    "eyeColors",
    "eyeGradient",
    "bodyPattern",
    "cornerEyePattern",
    "cornerEyeDotPattern",
    "eyeShapes",
    "moduleScale",
    "imageSettings",
    "bgRadius",
    "backdrop",
    "shape",
)
T2_PROPS = ("frame", "halo", "shadow")
T3_PROPS = ("finish", "art")
DESIGN_PROPS = (*T1_PROPS, *T2_PROPS, *T3_PROPS)
# Props that only make sense inside JavaScript
JS_ONLY_PROPS = ("isOGContext", "customProps", "customTemplate")
# Dropped without an error, as the engine drops it (withdrawn-props.ts)
WITHDRAWN_PROPS = ("templateId",)

COLOR_PROPS = ("bgColor", "fgColor", "eyeColor", "dotColor")
T1_PAINTS = ("solid", "linear", "radial")
T2_PAINTS = ("angular", "image", "palette")

_SNAKE = re.compile(r"_([a-z0-9])")


def camel(name: str) -> str:
    """``body_pattern`` → ``bodyPattern``; camelCase names pass through."""
    return _SNAKE.sub(lambda m: m.group(1).upper(), name)


def _positions(value: Any) -> Any:
    """Per-eye dicts accept ``top_left`` as well as ``topLeft``."""
    if isinstance(value, Mapping):
        mapping = cast("Mapping[str, Any]", value)
        return {camel(key): item for key, item in mapping.items()}
    return value


def merge(design: Mapping[str, Any] | None, props: Mapping[str, Any]) -> dict[str, Any]:
    """One camelCase design from a design dict and keyword arguments (which win).

    Top-level keys and per-eye keys may be snake_case in either.
    """
    merged: dict[str, Any] = {}
    if design is not None:
        if not isinstance(design, Mapping):  # pyright: ignore[reportUnnecessaryIsInstance]
            raise DesignError(f"design must be a dict, not {type(design).__name__}")
        for key, value in design.items():
            merged[camel(key)] = copy.deepcopy(value)
    for key, value in props.items():
        merged[camel(key)] = copy.deepcopy(value)
    for key in ("eyeColors", "eyeShapes"):
        if key in merged:
            merged[key] = _positions(merged[key])
    for key in WITHDRAWN_PROPS:
        merged.pop(key, None)
    return merged


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def _number(
    path: str, value: Any, minimum: float | None = None, maximum: float | None = None
) -> None:
    if not _is_number(value):
        raise DesignError(f"{path} must be a number, got {value!r}")
    if minimum is not None and value < minimum:
        raise DesignError(f"{path} must be at least {minimum}, got {value!r}")
    if maximum is not None and value > maximum:
        raise DesignError(f"{path} must be at most {maximum}, got {value!r}")


def _string(path: str, value: Any) -> None:
    if not isinstance(value, str):
        raise DesignError(f"{path} must be a string, got {value!r}")


def _boolean(path: str, value: Any) -> None:
    if not isinstance(value, bool):
        raise DesignError(f"{path} must be true or false, got {value!r}")


def _dict(path: str, value: Any) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise DesignError(f"{path} must be an object, got {value!r}")
    return cast("dict[str, Any]", value)


def _one_of(path: str, value: Any, *choices: tuple[str, ...]) -> None:
    allowed = [choice for group in choices for choice in group]
    if value not in allowed:
        raise DesignError(f"{path} must be one of {', '.join(allowed)}; got {value!r}")


class _Check:
    """Validates a design and collects what it uses above T1."""

    def __init__(self) -> None:
        self.unsupported: list[str] = []

    def paint(self, path: str, value: Any) -> None:
        if isinstance(value, str):
            return
        paint = _dict(path, value)
        kind = paint.get("type")
        if kind in T2_PAINTS:
            self.unsupported.append(f"{path} ({kind} paint)")
            return
        if kind == "solid":
            _string(f"{path}.color", paint.get("color"))
            return
        if kind not in ("linear", "radial"):
            raise DesignError(
                f"{path} must be a colour string or a paint with type solid, linear, radial, "
                f"angular, image or palette; got {value!r}"
            )
        stops = paint.get("stops")
        if not isinstance(stops, list) or len(cast("list[Any]", stops)) < 2:
            raise DesignError(f"{path}.stops must be a list of at least 2 stops")
        for index, stop in enumerate(cast("list[Any]", stops)):
            stop_dict = _dict(f"{path}.stops[{index}]", stop)
            _string(f"{path}.stops[{index}].color", stop_dict.get("color"))
            _number(f"{path}.stops[{index}].offset", stop_dict.get("offset"), 0, 100)
        if kind == "linear" and "angle" in paint:
            _number(f"{path}.angle", paint["angle"])

    def eye_paint(self, path: str, _part: str, value: Any) -> None:
        self.paint(path, value)

    def eye_shape(self, path: str, part: str, value: Any) -> None:
        if part == "outer":
            self.outer(path, value)
        else:
            self.inner(path, value)

    def outer(self, path: str, value: Any) -> None:
        if value in RETIRED_CORNER_EYE_PATTERNS:
            self.unsupported.append(f"{path} {value!r} (retired)")
            return
        _one_of(path, value, CORNER_EYE_PATTERNS, WITHDRAWN_CORNER_EYE_PATTERNS)

    def inner(self, path: str, value: Any) -> None:
        if value in RETIRED_CORNER_EYE_DOT_PATTERNS:
            self.unsupported.append(f"{path} {value!r} (retired)")
            return
        _one_of(path, value, CORNER_EYE_DOT_PATTERNS, WITHDRAWN_CORNER_EYE_DOT_PATTERNS)

    def per_eye(self, path: str, value: Any, check: Callable[[str, str, Any], None]) -> None:
        eyes = _dict(path, value)
        for position in EYE_POSITIONS:
            if position in eyes:
                override = _dict(f"{path}.{position}", eyes[position])
                for part in ("outer", "inner"):
                    if part in override:
                        check(f"{path}.{position}.{part}", part, override[part])

    def image_settings(self, value: Any) -> None:
        settings = _dict("imageSettings", value)
        for required in ("src", "width", "height", "excavate"):
            if required not in settings:
                raise DesignError(f"imageSettings.{required} is required")
        _string("imageSettings.src", settings["src"])
        _number("imageSettings.width", settings["width"])
        _number("imageSettings.height", settings["height"])
        _boolean("imageSettings.excavate", settings["excavate"])
        for key in ("x", "y"):
            if key in settings:
                _number(f"imageSettings.{key}", settings[key])
        if "padding" in settings:
            _number("imageSettings.padding", settings["padding"], 0)
        if "shape" in settings:
            _one_of("imageSettings.shape", settings["shape"], LOGO_SHAPES)
        if "plate" in settings:
            _string("imageSettings.plate", settings["plate"])


def check(design: dict[str, Any]) -> list[str]:
    """Raises DesignError for a design the schema refuses; returns what only the API draws."""
    c = _Check()
    for key in design:
        if key in JS_ONLY_PROPS:
            raise DesignError(f"{key} only works in the JavaScript engine")
        if key not in DESIGN_PROPS:
            raise DesignError(f"unknown design prop {key!r}")
    for key, value in design.items():
        if key == "size":
            _number("size", value)
            if value <= 0:
                raise DesignError(f"size must be more than 0, got {value!r}")
        elif key == "level":
            _one_of("level", value, LEVELS)
        elif key in ("exactLevel", "autoLevel"):
            _boolean(key, value)
        elif key == "margin":
            _number("margin", value, 0)
        elif key in COLOR_PROPS:
            c.paint(key, value)
        elif key == "eyeColors":
            c.per_eye(key, value, c.eye_paint)
        elif key == "eyeGradient":
            _one_of(key, value, EYE_GRADIENT_SPANS)
        elif key == "bodyPattern":
            _one_of(key, value, BODY_PATTERNS, WITHDRAWN_BODY_PATTERNS)
        elif key == "cornerEyePattern":
            c.outer(key, value)
        elif key == "cornerEyeDotPattern":
            c.inner(key, value)
        elif key == "eyeShapes":
            c.per_eye(key, value, c.eye_shape)
        elif key == "moduleScale":
            _number(key, value, 0.5, 1)
        elif key == "imageSettings":
            c.image_settings(value)
        elif key == "bgRadius":
            _number(key, value, 0, 0.5)
        elif key == "backdrop":
            _string(key, value)
        elif key == "shape":
            if isinstance(value, dict):
                c.unsupported.append("shape (silhouette)")
            elif value in ("circle", "heart"):
                c.unsupported.append(f"shape {value!r}")
            elif value != "square":
                raise DesignError(
                    f"shape must be square, circle, heart or a silhouette; got {value!r}"
                )
        elif key == "finish":
            _one_of(key, value, MODULE_FINISHES)
            if value != "flat":
                c.unsupported.append(f"finish {value!r}")
        elif key == "frame":
            # A frame of style "none" draws nothing, as in the engine
            style = value.get("style") if isinstance(value, dict) else value  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
            if style and style != "none":
                c.unsupported.append("frame")
        elif key in ("halo", "shadow", "art"):
            c.unsupported.append(key)
    return c.unsupported


def local(design: dict[str, Any]) -> dict[str, Any]:
    """The design checked for local drawing: raises UnsupportedLocally above T1."""
    unsupported = check(design)
    if unsupported:
        raise UnsupportedLocally(unsupported)
    return design
