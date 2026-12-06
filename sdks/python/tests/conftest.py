from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parent))


def pytest_terminal_summary(terminalreporter: pytest.TerminalReporter) -> None:
    from test_conformance import LEVELS  # noqa: PLC0415

    if LEVELS:
        parts = ", ".join(f"{count} {level}" for level, count in sorted(LEVELS.items()))
        terminalreporter.write_line(f"conformance corpus: {parts}")
