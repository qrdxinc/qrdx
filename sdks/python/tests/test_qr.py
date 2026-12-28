"""``qrdx.QR``: the public drawing API, its design rules and its errors."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from corpus import CORPUS, case

import qrdx

DEFAULT = case("default-url")


def test_snake_case_keywords_and_a_camel_case_dict_draw_the_same() -> None:
    design = case("mixed-brand")["input"]["design"]
    value = case("mixed-brand")["input"]["value"]
    snake = {
        "size": design["size"],
        "margin": design["margin"],
        "level": design["level"],
        "fg_color": design["fgColor"],
        "bg_color": design["bgColor"],
        "body_pattern": design["bodyPattern"],
        "corner_eye_pattern": design["cornerEyePattern"],
        "corner_eye_dot_pattern": design["cornerEyeDotPattern"],
        "eye_color": design["eyeColor"],
        "dot_color": design["dotColor"],
        "bg_radius": design["bgRadius"],
        "image_settings": design["imageSettings"],
    }
    expected = case("mixed-brand")["expected"]["svg"]
    assert qrdx.QR(value, design).svg() == expected
    assert qrdx.QR(value, **snake).svg() == expected
    assert qrdx.make(value, design).svg() == expected


def test_keywords_win_over_the_dict() -> None:
    code = qrdx.QR("https://qrdx.dev/sdk", {"bodyPattern": "circle"}, body_pattern="square")
    assert code.design["bodyPattern"] == "square"


def test_per_eye_keys_in_snake_case() -> None:
    data = case("eye-shapes-partial")
    shapes = data["input"]["design"]["eyeShapes"]
    snake = {"top_right": shapes["topRight"], "bottom_left": shapes["bottomLeft"]}
    code = qrdx.QR(
        data["input"]["value"],
        corner_eye_pattern="rounded",
        corner_eye_dot_pattern="rounded",
        eye_shapes=snake,
    )
    assert code.svg() == data["expected"]["svg"]


def test_properties() -> None:
    code = qrdx.QR(DEFAULT["input"]["value"])
    expected = DEFAULT["expected"]
    assert (code.version, code.level, code.mask, code.module_count) == (
        expected["version"],
        expected["level"],
        expected["mask"],
        expected["moduleCount"],
    )
    assert ["".join("1" if d else "0" for d in row) for row in code.matrix] == expected["matrix"]
    assert code.value == DEFAULT["input"]["value"]
    assert repr(code) == f"QR({code.value!r}, version=2, level='Q')"
    # Copies: changing them leaves the code alone
    code.matrix[0][0] = not code.matrix[0][0]
    code.design["size"] = 1
    assert ["".join("1" if d else "0" for d in row) for row in code.matrix] == expected["matrix"]
    assert "size" not in code.design


def test_withdrawn_names_draw_as_their_replacement() -> None:
    value = "https://qrdx.dev/sdk"
    assert (
        qrdx.QR(value, body_pattern="pebble").svg() == qrdx.QR(value, body_pattern="rounded").svg()
    )
    assert (
        qrdx.QR(value, corner_eye_pattern="stamp").svg()
        == qrdx.QR(value, corner_eye_pattern="notch").svg()
    )
    assert (
        qrdx.QR(value, corner_eye_dot_pattern="bevel").svg()
        == qrdx.QR(value, corner_eye_dot_pattern="square").svg()
    )


def test_template_id_is_dropped_like_the_engine_drops_it() -> None:
    value = "https://qrdx.dev/sdk"
    assert qrdx.QR(value, {"templateId": "arrow"}).svg() == qrdx.QR(value).svg()


def test_a_frame_of_style_none_draws_nothing() -> None:
    value = "https://qrdx.dev/sdk"
    assert qrdx.QR(value, frame={"style": "none"}).svg() == qrdx.QR(value).svg()
    assert qrdx.QR(value, finish="flat").svg() == qrdx.QR(value).svg()


@pytest.mark.parametrize(
    ("design", "named"),
    [
        ({"frame": {"style": "banner-bottom"}}, ["frame"]),
        ({"shape": "heart"}, ["shape 'heart'"]),
        (
            {"shape": {"type": "silhouette", "width": 8, "height": 8, "cells": "1" * 64}},
            ["shape (silhouette)"],
        ),
        ({"halo": {"color": "#e5e7eb"}, "shadow": {"opacity": 0.3}}, ["halo", "shadow"]),
        ({"finish": "gloss"}, ["finish 'gloss'"]),
        ({"art": {"mode": "logo", "image": {}}}, ["art"]),
        ({"cornerEyePattern": "curly"}, ["cornerEyePattern 'curly' (retired)"]),
        (
            {"eyeShapes": {"topLeft": {"inner": "star"}}},
            ["eyeShapes.topLeft.inner 'star' (retired)"],
        ),
        ({"bgColor": {"type": "angular", "stops": []}}, ["bgColor (angular paint)"]),
        (
            {"eyeColors": {"topRight": {"outer": {"type": "image", "src": "data:,"}}}},
            ["eyeColors.topRight.outer (image paint)"],
        ),
    ],
)
def test_styles_only_the_api_draws_are_named(design: dict[str, object], named: list[str]) -> None:
    with pytest.raises(qrdx.UnsupportedLocally) as raised:
        qrdx.QR("https://qrdx.dev", design)
    assert raised.value.props == named
    assert "client.render" in str(raised.value)


@pytest.mark.parametrize(
    ("design", "message"),
    [
        ({"bodyPatern": "circle"}, "unknown design prop 'bodyPatern'"),
        ({"isOGContext": True}, "only works in the JavaScript engine"),
        ({"size": 0}, "size must be more than 0"),
        ({"size": True}, "size must be a number"),
        ({"level": "X"}, "level must be one of L, M, Q, H"),
        ({"margin": -1}, "margin must be at least 0"),
        ({"moduleScale": 0.2}, "moduleScale must be at least 0.5"),
        ({"bgRadius": 0.8}, "bgRadius must be at most 0.5"),
        ({"bodyPattern": "triangle"}, "bodyPattern must be one of"),
        ({"cornerEyeDotPattern": "pebble"}, "cornerEyeDotPattern must be one of"),
        ({"fgColor": 3}, "fgColor must be an object"),
        ({"fgColor": {"type": "conic"}}, "fgColor must be a colour string or a paint"),
        (
            {"fgColor": {"type": "linear", "stops": [{"color": "#000", "offset": 0}]}},
            "at least 2 stops",
        ),
        (
            {
                "fgColor": {
                    "type": "linear",
                    "stops": [{"color": "#000", "offset": 0}, {"color": "#fff", "offset": 101}],
                }
            },
            "offset must be at most 100",
        ),
        ({"eyeShapes": {"topLeft": {"outer": "blob"}}}, "eyeShapes.topLeft.outer must be one of"),
        (
            {"imageSettings": {"src": "data:,", "width": 10, "height": 10}},
            "imageSettings.excavate is required",
        ),
        (
            {
                "imageSettings": {
                    "src": "data:,",
                    "width": 10,
                    "height": 10,
                    "excavate": True,
                    "shape": "star",
                }
            },
            "imageSettings.shape",
        ),
        ({"exactLevel": "yes"}, "exactLevel must be true or false"),
        ({"shape": "triangle"}, "shape must be square, circle, heart"),
    ],
)
def test_designs_the_schema_refuses(design: dict[str, object], message: str) -> None:
    with pytest.raises(qrdx.DesignError, match=message.replace("(", r"\(").replace(")", r"\)")):
        qrdx.QR("https://qrdx.dev", design)


def test_value_must_be_text() -> None:
    with pytest.raises(TypeError):
        qrdx.QR(b"bytes")  # type: ignore[arg-type]


@pytest.mark.parametrize(
    ("value", "drawn"),
    [
        ("hi \ud83d", "hi \ufffd"),
        ("\ude00 hi", "\ufffd hi"),
        ("\ud83dx", "\ufffdx"),
        ("\ude00\ud83d", "\ufffd\ufffd"),
        ("\ud83d😀\ude00", "\ufffd😀\ufffd"),
        # Both halves as two code points are the emoji, as in JavaScript
        ("\ud83d\ude00", "😀"),
    ],
)
def test_half_a_surrogate_pair_is_drawn_as_u_fffd(value: str, drawn: str) -> None:
    assert qrdx.QR(value).matrix == qrdx.QR(drawn).matrix


def test_data_too_long() -> None:
    with pytest.raises(qrdx.DataTooLongError):
        qrdx.QR("x" * 3000, level="H", exact_level=True)


def test_lists_match_the_design_schema() -> None:
    """The props and shape names this package knows are the corpus schema's."""
    from qrdx import _design

    schema = json.loads((CORPUS / "design.schema.json").read_text(encoding="utf-8"))
    defs = schema["$defs"]
    assert set(schema["properties"]) == set(_design.DESIGN_PROPS)
    assert defs["BodyPattern"]["enum"] == list(_design.BODY_PATTERNS)
    assert defs["CornerEyePattern"]["enum"] == [
        *_design.CORNER_EYE_PATTERNS,
        *_design.RETIRED_CORNER_EYE_PATTERNS,
    ]
    assert defs["CornerEyeDotPattern"]["enum"] == [
        *_design.CORNER_EYE_DOT_PATTERNS,
        *_design.RETIRED_CORNER_EYE_DOT_PATTERNS,
    ]
    assert defs["ModuleFinish"]["enum"] == list(_design.MODULE_FINISHES)
    assert defs["LogoShape"]["enum"] == list(_design.LOGO_SHAPES)
    manifest = json.loads((CORPUS / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["tiers"]["T1"]["props"] == list(_design.T1_PROPS)
    assert manifest["tiers"]["T2"]["props"] == list(_design.T2_PROPS)
    assert manifest["tiers"]["T3"]["props"] == list(_design.T3_PROPS)
    for prop, names in manifest["withdrawn"].items():
        known = {
            "bodyPattern": _design.WITHDRAWN_BODY_PATTERNS,
            "cornerEyePattern": _design.WITHDRAWN_CORNER_EYE_PATTERNS,
            "cornerEyeDotPattern": _design.WITHDRAWN_CORNER_EYE_DOT_PATTERNS,
        }[prop]
        assert sorted(names) == sorted(known)


def test_save_writes_svg_and_png(tmp_path: Path) -> None:
    code = qrdx.QR(DEFAULT["input"]["value"])
    code.save(tmp_path / "code.svg")
    assert (tmp_path / "code.svg").read_text(encoding="utf-8") == DEFAULT["expected"]["svg"]
    with pytest.raises(ValueError, match=r"use \.svg or \.png"):
        code.save(tmp_path / "code.gif")
    pytest.importorskip("resvg_py")
    code.save(tmp_path / "code.png", width=300)
    data = (tmp_path / "code.png").read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    assert int.from_bytes(data[16:20], "big") == 300


def test_png_defaults_to_the_design_size() -> None:
    pytest.importorskip("resvg_py")
    png = qrdx.QR("https://qrdx.dev", size=200).png()
    assert int.from_bytes(png[16:20], "big") == 200
    with pytest.raises(ValueError, match="at least 1"):
        qrdx.QR("https://qrdx.dev").png(0)


def test_png_leaves_out_a_logo_that_isnt_a_data_url() -> None:
    pytest.importorskip("resvg_py")
    logo = {"src": "/etc/hosts", "width": 24, "height": 24, "excavate": True}
    code = qrdx.QR("https://qrdx.dev", level="H", image_settings=logo)
    assert 'href="/etc/hosts"' in code.svg()
    without = qrdx.QR("https://qrdx.dev", level="H", image_settings={**logo, "src": ""})
    assert code.png() == without.png()
