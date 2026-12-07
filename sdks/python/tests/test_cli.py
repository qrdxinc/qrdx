"""``python -m qrdx``."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest

import qrdx
from qrdx._cli import main


def test_svg_to_standard_output(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["https://qrdx.dev", "--size", "128"]) == 0
    assert capsys.readouterr().out == qrdx.QR("https://qrdx.dev").svg() + "\n"


def test_flags_map_to_the_design(capsys: pytest.CaptureFixture[str]) -> None:
    args = [
        "https://qrdx.dev",
        "--size", "240", "--margin", "2", "-l", "H", "--exact-level",
        "--body", "rounded", "--eye", "leaf", "--dot", "leaf",
        "--fg", '{"type":"linear","angle":45,"stops":[{"color":"#0f172a","offset":0},{"color":"#1d4ed8","offset":100}]}',
        "--bg", "#f8fafc", "--eye-color", "#0f172a", "--dot-color", "#1d4ed8", "--module-scale", "0.9",
    ]  # fmt: skip
    assert main(args) == 0
    expected = qrdx.QR(
        "https://qrdx.dev",
        size=240,
        margin=2,
        level="H",
        exact_level=True,
        body_pattern="rounded",
        corner_eye_pattern="leaf",
        corner_eye_dot_pattern="leaf",
        fg_color={
            "type": "linear",
            "angle": 45,
            "stops": [{"color": "#0f172a", "offset": 0}, {"color": "#1d4ed8", "offset": 100}],
        },
        bg_color="#f8fafc",
        eye_color="#0f172a",
        dot_color="#1d4ed8",
        module_scale=0.9,
    )
    assert capsys.readouterr().out.strip() == expected.svg()


def test_design_file_and_flags(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    design = tmp_path / "design.json"
    design.write_text(
        json.dumps({"size": 160, "bodyPattern": "classy", "fgColor": "#365314"}), encoding="utf-8"
    )
    assert main(["mailto:hello@qrdx.dev", "--design", str(design), "--fg", "#111827"]) == 0
    expected = qrdx.QR("mailto:hello@qrdx.dev", size=160, body_pattern="classy", fg_color="#111827")
    assert capsys.readouterr().out.strip() == expected.svg()


def test_logo_file_is_embedded(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    logo = Path(__file__).resolve().parents[2] / "conformance" / "fixtures" / "logo.png"
    assert main(["https://qrdx.dev", "--logo", str(logo), "--logo-shape", "circle"]) == 0
    svg = capsys.readouterr().out
    assert 'href="data:image/png;base64,' in svg
    assert "qrdx-logo-" in svg


def test_writes_files(tmp_path: Path) -> None:
    assert main(["https://qrdx.dev", "-o", str(tmp_path / "code.svg")]) == 0
    assert (tmp_path / "code.svg").read_text(encoding="utf-8").startswith('<svg height="512"')
    pytest.importorskip("resvg_py")
    assert main(["https://qrdx.dev", "-o", str(tmp_path / "code.png"), "--width", "100"]) == 0
    assert (tmp_path / "code.png").read_bytes()[:8] == b"\x89PNG\r\n\x1a\n"


def test_unknown_extension_is_a_usage_error(tmp_path: Path) -> None:
    with pytest.raises(SystemExit) as exited:
        main(["x", "-o", str(tmp_path / "code.gif")])
    assert exited.value.code == 2


def test_errors_exit_with_a_message(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    bad = tmp_path / "bad.json"
    bad.write_text("{nope", encoding="utf-8")
    assert main(["x", "--design", str(bad)]) == 1
    assert "bad.json isn't valid JSON" in capsys.readouterr().err
    framed = tmp_path / "framed.json"
    framed.write_text(json.dumps({"frame": {"style": "banner-bottom"}}), encoding="utf-8")
    assert main(["x", "--design", str(framed)]) == 2
    assert "client.render" in capsys.readouterr().err
    assert main(["x" * 3000, "-l", "H", "--exact-level"]) == 1


def test_python_dash_m(tmp_path: Path) -> None:
    result = subprocess.run(
        [sys.executable, "-m", "qrdx", "--version"], capture_output=True, text=True, check=True
    )
    assert result.stdout.strip() == f"qrdx {qrdx.__version__}"
