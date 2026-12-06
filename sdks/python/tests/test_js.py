"""JavaScript number formatting and hashing (``sdks/conformance/README.md``)."""

from __future__ import annotations

import pytest

from qrdx._js import SCALE_DECIMALS, fmt, hash_string, js_round, json_stringify, number


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        # The table in the corpus README, "Numbers in the SVG"
        (12.345678901234567, "12.346"),
        (4.5, "4.5"),
        (4, "4"),
        (0.0005, "0.001"),
        (-0.0005, "0"),
        (0.0015, "0.002"),
        (-0.0015, "-0.001"),
        (1.0005, "1.001"),
        (-1.0005, "-1"),
        (0.5005, "0.5"),
        (123456.7895, "123456.79"),
        (-0.0001, "0"),
    ],
)
def test_fmt_matches_the_corpus_table(value: float, expected: str) -> None:
    assert fmt(value) == expected


def test_fmt_with_scale_decimals() -> None:
    assert fmt(0.85, SCALE_DECIMALS) == "0.85"
    assert fmt(2 / 3, SCALE_DECIMALS) == "0.666667"


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        (0, "0"),
        (-0.0, "0"),
        (100.0, "100"),
        (1e21, "1e+21"),
        (1e20, "100000000000000000000"),
        (0.000001, "0.000001"),
        (0.0000001, "1e-7"),
        (1.5e-7, "1.5e-7"),
        (123.456, "123.456"),
        (-2.5, "-2.5"),
        (2**53, "9007199254740992"),
        (0.1 + 0.2, "0.30000000000000004"),
    ],
)
def test_number_writes_like_javascript(value: float, expected: str) -> None:
    assert number(value) == expected


def test_js_round_rounds_half_up() -> None:
    assert js_round(2.5) == 3
    assert js_round(-2.5) == -2
    assert js_round(0.49999999999999994) == 0
    assert js_round(-0.5) == 0


def test_hash_string_matches_the_corpus_examples() -> None:
    # The two ids the corpus README works through
    seed = '[{"type":"linear","stops":[{"color":"#1d4ed8","offset":0},{"color":"#7c3aed","offset":100}]},128]'
    assert hash_string(seed) == "ptrjta"
    assert hash_string("circle|52|52|24|24") == "3f39wf"


def test_json_stringify_matches_javascript() -> None:
    paint = {
        "type": "linear",
        "stops": [{"color": "#1d4ed8", "offset": 0}, {"color": "#7c3aed", "offset": 100.0}],
    }
    assert json_stringify([paint, 128]) == (
        '[{"type":"linear","stops":[{"color":"#1d4ed8","offset":0},{"color":"#7c3aed","offset":100}]},128]'
    )
    assert (
        json_stringify({"b": 1, "2": True, "a": None, "1": "x"})
        == '{"1":"x","2":true,"b":1,"a":null}'
    )
    assert json_stringify('é\n"\\🎉') == '"é\\n\\"\\\\🎉"'
    assert json_stringify("\ud800") == '"\\ud800"'
