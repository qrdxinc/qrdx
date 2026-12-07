"""The conformance corpus (``sdks/conformance``): every T1 case must pass.

Each case passes at the first of: the SVG byte for byte, the SVG after
normalisation, or the PNG within the corpus tolerance. T2 cases are skipped:
this release draws T1, and sends T2 designs to the API.
"""

from __future__ import annotations

from collections import Counter

import pytest
from corpus import CORPUS, case, case_ids, manifest, normalize_svg, png_difference

import qrdx

LEVELS: Counter[str] = Counter()


def _matrix(code: qrdx.QR) -> list[str]:
    return ["".join("1" if dark else "0" for dark in row) for row in code.matrix]


@pytest.mark.parametrize("case_id", case_ids())
def test_case(case_id: str) -> None:
    data = case(case_id)
    if data["tier"] != "T1":
        LEVELS["skipped"] += 1
        pytest.skip(f"{data['tier']}: drawn by the QRdx API in this release")
    code = qrdx.QR(data["input"]["value"], data["input"]["design"])
    expected = data["expected"]
    assert code.version == expected["version"]
    assert code.level == expected["level"]
    assert code.mask == expected["mask"]
    assert code.module_count == expected["moduleCount"]
    assert _matrix(code) == expected["matrix"]
    if expected["svg"] is None:
        LEVELS["matrix-only"] += 1
        return
    svg = code.svg()
    if svg == expected["svg"]:
        LEVELS["exact"] += 1
        return
    if normalize_svg(svg) == normalize_svg(expected["svg"]):
        LEVELS["normalised"] += 1
        return
    pytest.importorskip("resvg_py", reason="the PNG backstop needs the png extra")
    tolerance = manifest()["png"]["tolerance"]
    reference = (CORPUS / "cases" / expected["png"]["file"]).read_bytes()
    share = png_difference(code.png(expected["png"]["width"]), reference, tolerance["channel"])
    assert share is not None, "PNG size differs from the corpus"
    assert share <= tolerance["share"], f"{share:.4%} of pixels differ"
    LEVELS["png"] += 1


def test_corpus_engine_version() -> None:
    """The corpus this release passes is the one ENGINE_VERSION names."""
    assert manifest()["engine"]["version"] == qrdx.ENGINE_VERSION


@pytest.mark.parametrize("case_id", [c for c in case_ids("T1") if case(c)["expected"]["png"]])
def test_png_matches_corpus(case_id: str) -> None:
    """``QR.png()`` against the corpus PNG, within its tolerance."""
    pytest.importorskip("resvg_py", reason="PNG output needs the png extra")
    data = case(case_id)
    expected = data["expected"]["png"]
    tolerance = manifest()["png"]["tolerance"]
    code = qrdx.QR(data["input"]["value"], data["input"]["design"])
    share = png_difference(
        code.png(expected["width"]),
        (CORPUS / "cases" / expected["file"]).read_bytes(),
        tolerance["channel"],
    )
    assert share is not None, "PNG size differs from the corpus"
    assert share <= tolerance["share"], f"{share:.4%} of pixels differ"
